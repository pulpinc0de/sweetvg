import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { multiplicarMonto } from '../../../common/utils/dinero';
import { fechaLocalISO } from '../../../common/utils/fechas';
import type { Configuracion } from '../../../config/configuracion';
import {
  CorreoService,
  type MensajeCorreo,
} from '../../../integraciones/correo/correo.service';
import { plantillaCompraConfirmada } from '../../../integraciones/correo/plantillas/compra-confirmada.plantilla';
import {
  MercadoPagoService,
  type DatosDeNotificacion,
  type OrdenExterna,
} from '../../../integraciones/mercadopago/mercadopago.service';
import { ClientesService } from '../../clientes/clientes.service';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import {
  EstadoPago,
  TipoPago,
  type Pago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { Venta } from '../../punto-venta/ventas/entities/venta.entity';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import { CarritoService } from '../carrito/carrito.service';
import { ConfirmacionDeSaldoService } from './confirmacion-saldo.service';
import {
  ConfirmacionDeSenaService,
  type AvisosDeSena,
} from './confirmacion-sena.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que se cobra de cada producto, para mostrarlo en el checkout de la billetera virtual. */
export interface LineaDeCobro {
  titulo: string;
  cantidad: number;
  precioUnitario: number;
}

/** Lo que quedó confirmado al procesar un pago, con los avisos que hay que mandar. */
type Confirmado =
  | { tipo: 'compra'; correo: MensajeCorreo | null }
  /** La seña o el saldo de un pedido: los avisos se mandan igual. */
  | { tipo: 'sena'; avisos: AvisosDeSena };

export interface Notificacion extends DatosDeNotificacion {
  /** Tipo de evento (`order`, `payment`, …). */
  tipo?: string;
}

/**
 * Pago online con billetera virtual: inicia el cobro (una orden en MercadoPago) y confirma la
 * compra o la seña de un pedido cuando MercadoPago avisa que se acreditó. La confirmación llega por una notificación
 * (webhook) que puede repetirse o llegar desordenada, así que confirmar es idempotente.
 */
@Injectable()
export class PagosOnlineService {
  private readonly logger = new Logger(PagosOnlineService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly mercadoPago: MercadoPagoService,
    private readonly pagos: PagosService,
    private readonly ventas: VentasService,
    private readonly stockVidriera: StockVidrieraService,
    private readonly carrito: CarritoService,
    private readonly clientes: ClientesService,
    private readonly correo: CorreoService,
    private readonly sena: ConfirmacionDeSenaService,
    private readonly saldo: ConfirmacionDeSaldoService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /**
   * Genera el cobro de una compra en MercadoPago y devuelve la dirección del checkout. La orden
   * queda anotada en el pago: es la única que se acepta como válida para confirmarlo. Si el cliente
   * reintenta, la orden anterior se cancela para que no se pueda pagar dos veces.
   */
  iniciarCobro(
    venta: Venta,
    pago: Pago,
    lineas: LineaDeCobro[],
    emailComprador: string | null,
  ): Promise<string> {
    return this.abrirCobro(
      pago,
      lineas,
      `${this.urlFrontend}/compra/${venta.id}`,
      emailComprador,
      // Si vuelve sin pagar, lo más útil es el carrito: la compra sigue armada para reintentar.
      `${this.urlFrontend}/carrito`,
    );
  }

  /** Lo mismo para la seña de un pedido: un solo ítem por el monto de la seña. */
  iniciarCobroDeSena(
    pedido: Pick<Pedido, 'id' | 'numeroPedido'>,
    pago: Pago,
    emailComprador: string | null,
  ): Promise<string> {
    return this.abrirCobro(
      pago,
      [
        {
          titulo: `Seña del pedido N° ${pedido.numeroPedido}`,
          cantidad: 1,
          precioUnitario: pago.monto,
        },
      ],
      `${this.urlFrontend}/pedido/${pedido.id}`,
      emailComprador,
    );
  }

  /** Lo mismo para el saldo de un pedido listo: un solo ítem por lo que falta pagar. */
  iniciarCobroDeSaldo(
    pedido: Pick<Pedido, 'id' | 'numeroPedido'>,
    pago: Pago,
    emailComprador: string | null,
  ): Promise<string> {
    return this.abrirCobro(
      pago,
      [
        {
          titulo: `Saldo del pedido N° ${pedido.numeroPedido}`,
          cantidad: 1,
          precioUnitario: pago.monto,
        },
      ],
      `${this.urlFrontend}/pedido/${pedido.id}`,
      emailComprador,
    );
  }

  private async abrirCobro(
    pago: Pago,
    lineas: LineaDeCobro[],
    urlRetorno: string,
    emailComprador: string | null,
    urlSinPago?: string,
  ): Promise<string> {
    if (pago.idOperacionExterno) {
      await this.mercadoPago.cancelarOrden(pago.idOperacionExterno);
    }
    const { idOrden, urlPago } = await this.mercadoPago.crearCobro({
      // MercadoPago devuelve esta referencia con la orden.
      referenciaExterna: pago.id,
      items: lineas,
      urlRetorno,
      urlSinPago,
      emailComprador,
    });
    await this.pagos.registrarOrdenExterna(pago.id, idOrden);
    return urlPago;
  }

  /**
   * Procesa una notificación de MercadoPago. Primero verifica la firma; después consulta la
   * orden directamente a MercadoPago (lo que diga la notificación no se toma como cierto).
   */
  async recibirNotificacion(notificacion: Notificacion): Promise<void> {
    if (!this.mercadoPago.verificarFirma(notificacion)) {
      throw new ErrorDeNegocio(
        'La notificación no es válida.',
        401,
        'SIN_PERMISO',
      );
    }
    // Solo interesan los avisos de órdenes; los demás eventos se reconocen y se ignoran.
    if (notificacion.tipo !== 'order' || !notificacion.idDato) return;

    await this.procesar(
      await this.mercadoPago.obtenerOrden(notificacion.idDato),
    );
  }

  /** Para cuando la notificación no llega: consulta a MercadoPago cómo quedó la orden. */
  async verificarEstado(pago: Pago): Promise<void> {
    if (!pago.idOperacionExterno) return;
    await this.procesar(
      await this.mercadoPago.obtenerOrden(pago.idOperacionExterno),
    );
  }

  /**
   * Cierra un cobro que el cliente dejó sin terminar. Primero consulta cómo quedó en
   * MercadoPago (puede que se haya pagado y la notificación no llegó). Si sigue abierto, cancela
   * la orden para que no se pueda pagar más tarde con un precio o una hora de retiro vencidos, y
   * vuelve a consultar por si se pagó justo antes de cancelar. La venta no se anula: el cliente
   * puede retomarla con el mismo carrito.
   */
  async cerrarSiAbandonado(pago: Pago): Promise<void> {
    if (!pago.idOperacionExterno) {
      // Nunca llegó a crearse la orden (MercadoPago no respondió): no hay nada que cancelar.
      await this.rechazarSiSigueEsperando(pago.id);
      return;
    }
    await this.verificarEstado(pago);
    if (!(await this.sigueEsperando(pago.id))) return;

    await this.mercadoPago.cancelarOrden(pago.idOperacionExterno);
    await this.verificarEstado(pago);
  }

  private async sigueEsperando(pagoId: string): Promise<boolean> {
    const actual = await this.pagos.buscarPorId(pagoId);
    return actual?.estado === EstadoPago.PendienteConfirmacion;
  }

  private async rechazarSiSigueEsperando(pagoId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const pago = await this.pagos.buscarBloqueado(manager, pagoId);
      if (pago?.estado === EstadoPago.PendienteConfirmacion) {
        await this.pagos.rechazar(manager, pago);
      }
    });
  }

  private async procesar(orden: OrdenExterna): Promise<void> {
    const referencia = orden.referenciaExterna;
    if (!referencia || !UUID.test(referencia)) {
      this.logger.warn(
        `Orden ${orden.id} de MercadoPago sin referencia conocida: se ignora.`,
      );
      return;
    }

    const confirmado = await this.dataSource.transaction(
      async (manager): Promise<Confirmado | null> => {
        const pago = await this.pagos.buscarBloqueado(manager, referencia);
        if (!pago) {
          this.logger.warn(
            `Orden ${orden.id} de MercadoPago sin cobro en el sistema: se ignora.`,
          );
          return null;
        }
        // Una notificación repetida no vuelve a confirmar nada.
        if (pago.estado === EstadoPago.Completado) return null;
        if (!pago.venta && !pago.pedido) {
          this.logger.warn(
            `El cobro ${pago.id} no tiene una venta ni un pedido asociado: se ignora.`,
          );
          return null;
        }
        // Solo vale la orden con la que se está cobrando ahora; las de intentos anteriores ya
        // se cancelaron y sus avisos tardíos no deben cambiar nada.
        if (pago.idOperacionExterno !== orden.id) {
          this.logger.warn(
            `La orden ${orden.id} no es la vigente del cobro ${pago.id}: se ignora.`,
          );
          return null;
        }

        if (orden.estado === 'aprobado') {
          const mismoMonto =
            Math.round(orden.montoPagado * 100) ===
            Math.round(pago.monto * 100);
          if (pago.pedido && pago.tipo === TipoPago.Saldo) {
            // Tampoco el saldo: si el monto no coincide, queda para revisión manual.
            return {
              tipo: 'sena',
              avisos: mismoMonto
                ? await this.saldo.confirmar(
                    manager,
                    pago,
                    pago.pedido.id,
                    orden.id,
                  )
                : await this.saldo.montoDistinto(
                    manager,
                    pago,
                    pago.pedido.id,
                    orden,
                  ),
            };
          }
          if (pago.pedido) {
            // No se confirma una seña por un monto distinto al esperado: queda para revisión manual.
            return {
              tipo: 'sena',
              avisos: mismoMonto
                ? await this.sena.confirmar(
                    manager,
                    pago,
                    pago.pedido.id,
                    orden.id,
                  )
                : await this.sena.montoDistinto(
                    manager,
                    pago,
                    pago.pedido.id,
                    orden,
                  ),
            };
          }
          if (!mismoMonto) {
            // No se confirma una compra por un monto distinto al esperado: queda para revisión manual.
            this.logger.error(
              `La orden ${orden.id} de MercadoPago acredita un monto distinto al esperado (esperado ${pago.monto}, acreditado ${orden.montoPagado}). No se confirmó la compra.`,
            );
            return null;
          }
          return {
            tipo: 'compra',
            correo: await this.confirmar(
              manager,
              pago,
              (pago.venta as Venta).id,
              orden.id,
            ),
          };
        } else if (
          orden.estado === 'rechazado' &&
          pago.estado === EstadoPago.PendienteConfirmacion
        ) {
          await this.pagos.rechazar(manager, pago);
        }
        return null;
      },
    );

    // Los correos salen recién cuando ya quedó confirmado: si fallan, el pago no se pierde.
    if (confirmado?.tipo === 'compra' && confirmado.correo) {
      await this.enviarConfirmacion(confirmado.correo);
    } else if (confirmado?.tipo === 'sena') {
      await this.sena.avisar(confirmado.avisos);
    }
  }

  private async enviarConfirmacion(mensaje: MensajeCorreo): Promise<void> {
    try {
      await this.correo.enviar(mensaje);
    } catch {
      // CorreoService ya registró el motivo; la compra queda confirmada igual.
      this.logger.warn(
        'La compra se confirmó, pero no se pudo enviar el correo de confirmación al cliente.',
      );
    }
  }

  /** La compra se paga: se registra el pago, se descuenta el stock y el carrito deja de estar activo. */
  private async confirmar(
    manager: EntityManager,
    pago: Pago,
    ventaId: string,
    idOrden: string,
  ): Promise<MensajeCorreo | null> {
    const venta = await this.ventas.cargarParaConfirmar(manager, ventaId);

    await this.pagos.completar(manager, pago, idOrden);
    await this.ventas.marcarPagada(manager, venta);

    const faltantes = await this.stockVidriera.descontar(
      manager,
      venta.detalles.map((d) => ({
        producto: d.producto,
        unidades: d.cantidad * d.modalidad.unidadesBase,
      })),
    );
    if (faltantes.length > 0) {
      // Alguien compró en el mostrador entre que se armó el carrito y se acreditó el pago.
      // El pago es válido y no se pierde, pero hay que revisarlo a mano.
      this.logger.warn(
        `La venta N° ${venta.numeroVenta} se pagó sin stock suficiente (${faltantes
          .map(
            (f) =>
              `producto ${f.productoId}: hacían falta ${f.necesarias}, había ${f.disponibles}`,
          )
          .join('; ')}). Revisarla manualmente.`,
      );
    }

    if (venta.carrito) {
      await this.carrito.marcarConvertido(manager, venta.carrito.id);
    }
    if (venta.cliente) {
      await this.clientes.registrarUltimaCompra(
        venta.cliente.id,
        fechaLocalISO(),
        manager,
      );
    }

    return this.armarCorreoDeConfirmacion(venta);
  }

  /** El correo de "recibimos tu pago"; null si el cliente no tiene un correo al que escribirle. */
  private armarCorreoDeConfirmacion(venta: Venta): MensajeCorreo | null {
    const persona = venta.cliente?.persona;
    if (!persona?.email || !venta.fechaHoraRetiro) return null;
    return plantillaCompraConfirmada({
      para: persona.email,
      nombre: persona.nombre,
      numeroVenta: venta.numeroVenta,
      lineas: venta.detalles.map((d) => ({
        descripcion: `${d.producto.nombre} (${d.modalidad.nombre})`,
        cantidad: d.cantidad,
        precioUnitario: d.precioUnitario,
        subtotal: multiplicarMonto(d.precioUnitario, d.cantidad),
      })),
      descuentoCupon: venta.montoDescuentoCupon,
      total: venta.montoTotal,
      retiro: venta.fechaHoraRetiro,
      enlace: `${this.urlFrontend}/compra/${venta.id}`,
    });
  }
}
