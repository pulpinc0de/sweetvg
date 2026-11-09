import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { fechaLocalISO } from '../../../common/utils/fechas';
import type { Configuracion } from '../../../config/configuracion';
import {
  MercadoPagoService,
  type DatosDeNotificacion,
  type PagoExterno,
} from '../../../integraciones/mercadopago/mercadopago.service';
import { ClientesService } from '../../clientes/clientes.service';
import { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import {
  EstadoPago,
  type Pago,
} from '../../punto-venta/pagos/entities/pago.entity';
import type { Venta } from '../../punto-venta/ventas/entities/venta.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { VentasService } from '../../punto-venta/ventas/ventas.service';
import { CarritoService } from '../carrito/carrito.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo que se cobra de cada producto, para mostrarlo en el checkout de la billetera virtual. */
export interface LineaDeCobro {
  titulo: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Notificacion extends DatosDeNotificacion {
  /** Tipo de evento (`payment`, `merchant_order`, …). */
  tipo?: string;
}

/**
 * Pago online con billetera virtual: inicia el cobro y confirma la compra cuando MercadoPago
 * avisa que se acreditó. La confirmación llega por una notificación (webhook) que puede
 * repetirse o llegar desordenada, así que confirmar es idempotente.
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
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** Genera el cobro en MercadoPago y devuelve la dirección del checkout. */
  async iniciarCobro(
    venta: Venta,
    pago: Pago,
    lineas: LineaDeCobro[],
  ): Promise<string> {
    const { urlPago } = await this.mercadoPago.crearCobro({
      // MercadoPago devuelve esta referencia en cada notificación del pago.
      referenciaExterna: pago.id,
      items: lineas,
      urlRetorno: `${this.urlFrontend}/compra/${venta.id}`,
    });
    return urlPago;
  }

  /**
   * Procesa una notificación de MercadoPago. Primero verifica la firma; después consulta el pago
   * directamente a MercadoPago (lo que diga la notificación no se toma como cierto).
   */
  async recibirNotificacion(notificacion: Notificacion): Promise<void> {
    if (!this.mercadoPago.verificarFirma(notificacion)) {
      throw new ErrorDeNegocio(
        'La notificación no es válida.',
        401,
        'SIN_PERMISO',
      );
    }
    // Solo interesan los avisos de pagos; los demás eventos se reconocen y se ignoran.
    if (notificacion.tipo !== 'payment' || !notificacion.idDato) return;

    await this.procesar(
      await this.mercadoPago.obtenerPago(notificacion.idDato),
    );
  }

  /** Para cuando la notificación no llega: consulta a MercadoPago cómo quedó el pago. */
  async verificarEstado(pago: Pago): Promise<void> {
    const externos = await this.mercadoPago.buscarPagosPorReferencia(pago.id);
    // Si alguno de los intentos fue aprobado, ese es el que vale.
    const elegido =
      externos.find((e) => e.estado === 'aprobado') ?? externos.at(-1);
    if (elegido) await this.procesar(elegido);
  }

  private async procesar(externo: PagoExterno): Promise<void> {
    const referencia = externo.referenciaExterna;
    if (!referencia || !UUID.test(referencia)) {
      this.logger.warn(
        `Pago ${externo.id} de MercadoPago sin referencia conocida: se ignora.`,
      );
      return;
    }

    await this.dataSource.transaction(async (manager) => {
      const pago = await this.pagos.buscarBloqueado(manager, referencia);
      if (!pago) {
        this.logger.warn(
          `Pago ${externo.id} de MercadoPago sin cobro en el sistema: se ignora.`,
        );
        return;
      }
      // Una notificación repetida no vuelve a confirmar nada.
      if (pago.estado === EstadoPago.Completado) return;
      if (!pago.venta) {
        this.logger.warn(
          `El cobro ${pago.id} no tiene una venta asociada: se ignora.`,
        );
        return;
      }

      if (externo.estado === 'aprobado') {
        const mismoMonto =
          Math.round(externo.monto * 100) === Math.round(pago.monto * 100);
        if (!mismoMonto) {
          // No se confirma una compra por un monto distinto al esperado: queda para revisión manual.
          this.logger.error(
            `El pago ${externo.id} de MercadoPago informa un monto distinto al esperado (esperado ${pago.monto}, recibido ${externo.monto}). No se confirmó la compra.`,
          );
          return;
        }
        await this.confirmar(manager, pago, pago.venta.id, externo.id);
      } else if (
        externo.estado === 'rechazado' &&
        pago.estado === EstadoPago.PendienteConfirmacion
      ) {
        await this.pagos.rechazar(manager, pago);
      }
    });
  }

  /** La compra se paga: se registra el pago, se descuenta el stock y el carrito deja de estar activo. */
  private async confirmar(
    manager: EntityManager,
    pago: Pago,
    ventaId: string,
    idExterno: string,
  ): Promise<void> {
    const venta = await this.ventas.cargarParaConfirmar(manager, ventaId);

    await this.pagos.completar(manager, pago, idExterno);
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
  }
}
