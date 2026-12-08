import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EntityManager } from 'typeorm';
import { formatearMonto, sumarMontos } from '../../../common/utils/dinero';
import { fechaLocalISO } from '../../../common/utils/fechas';
import type { Configuracion } from '../../../config/configuracion';
import {
  CorreoService,
  type MensajeCorreo,
} from '../../../integraciones/correo/correo.service';
import {
  plantillaPedidoSenadoParaAdministrador,
  plantillaSenaAcreditada,
  plantillaSenaParaRevisar,
} from '../../../integraciones/correo/plantillas/sena-pedido.plantilla';
import { ClientesService } from '../../clientes/clientes.service';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { calcularFechaLimiteCancelacion } from '../../pedidos-produccion/pedidos/pedidos.calculos';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import type { Pago } from '../../punto-venta/pagos/entities/pago.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { OrdenExterna } from '../../../integraciones/mercadopago/mercadopago.service';

type Administrador = { nombre: string; email: string };

/**
 * Los correos que salen cuando se procesa el pago de una seña. Se arman dentro de la transacción
 * pero se mandan recién cuando ya se confirmó: si el correo falla, el pago no se pierde.
 */
export interface AvisosDeSena {
  alCliente: MensajeCorreo | null;
  /** Se manda a cada Administrador activo. */
  alAdministrador: ((administrador: Administrador) => MensajeCorreo) | null;
}

/**
 * Qué pasa cuando MercadoPago avisa que se pagó la seña de un pedido: el pedido pasa a "Señado",
 * se genera su orden de producción y se avisa al cliente y al negocio. Si el pago no se puede
 * aplicar solo (monto distinto, pedido ya cancelado), el pedido no cambia y se alerta al
 * Administrador para que lo resuelva a mano.
 */
@Injectable()
export class ConfirmacionDeSenaService {
  private readonly logger = new Logger(ConfirmacionDeSenaService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly usuarios: UsuariosService,
    private readonly correo: CorreoService,
    private readonly clientes: ClientesService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** La seña se acreditó por el monto esperado. El pago queda completado en todos los casos: el dinero se cobró. */
  async confirmar(
    manager: EntityManager,
    pago: Pago,
    pedidoId: string,
    idOrden: string,
  ): Promise<AvisosDeSena> {
    const ahora = new Date();
    const { acreditada, pedido, orden } = await this.pedidos.acreditarSena(
      manager,
      pedidoId,
      ahora,
    );
    await this.pagos.completar(manager, pago, idOrden);

    if (!acreditada || !orden) {
      this.logger.error(
        `Se acreditó la seña del pedido N° ${pedido.numeroPedido}, que ya estaba en estado ${pedido.estado.nombre}: no se cambió el pedido. Revisarlo a mano.`,
      );
      const motivo =
        pedido.estado.nombre === NombreEstadoPedido.Cancelado
          ? 'Se acreditó la seña, pero el pedido ya se había cancelado por falta de pago. El pedido sigue cancelado: hay que contactar al cliente para resolverlo.'
          : `Se acreditó la seña, pero el pedido ya no esperaba el pago (estado: ${pedido.estado.nombre}). No se cambió nada: hay que revisarlo.`;
      return this.alertaParaRevisar(pedido, motivo);
    }

    // Un pedido señado cuenta como compra: el cliente deja de figurar como inactivo.
    await this.clientes.registrarUltimaCompra(
      pedido.cliente.id,
      fechaLocalISO(ahora),
      manager,
    );
    const persona = pedido.cliente.persona;
    const fechaLimiteCancelacion = calcularFechaLimiteCancelacion(
      pedido.plazoCancelacionHoras,
      ahora,
    ) as Date;
    return {
      alCliente: persona.email
        ? plantillaSenaAcreditada({
            para: persona.email,
            nombre: persona.nombre,
            numeroPedido: pedido.numeroPedido,
            montoSena: pago.monto,
            saldoPendiente: Math.max(
              0,
              sumarMontos([pedido.montoTotal, -pago.monto]),
            ),
            retiro: pedido.fechaEntregaComprometida,
            fechaLimiteCancelacion,
            enlace: `${this.urlFrontend}/pedido/${pedido.id}`,
          })
        : null,
      alAdministrador: (administrador) =>
        plantillaPedidoSenadoParaAdministrador({
          para: administrador.email,
          nombre: administrador.nombre,
          numeroPedido: pedido.numeroPedido,
          cliente: `${persona.nombre} ${persona.apellido}`,
          tipo: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
          retiro: pedido.fechaEntregaComprometida,
          montoSena: pago.monto,
          inicioSugerido: orden.fechaInicioSugerida,
        }),
    };
  }

  /** MercadoPago acreditó un monto distinto al de la seña: el pedido no se confirma y se alerta al Administrador. */
  async montoDistinto(
    manager: EntityManager,
    pago: Pago,
    pedidoId: string,
    orden: OrdenExterna,
  ): Promise<AvisosDeSena> {
    this.logger.error(
      `La orden ${orden.id} de MercadoPago acredita un monto distinto al de la seña (esperado ${pago.monto}, acreditado ${orden.montoPagado}). No se confirmó el pedido.`,
    );
    const pedido = await this.pedidos.cargarCompleto(manager, pedidoId);
    return this.alertaParaRevisar(
      pedido,
      `MercadoPago acreditó ${formatearMonto(orden.montoPagado)} y la seña esperada era ${formatearMonto(pago.monto)}. El pedido sigue pendiente de seña y no se generó la orden de producción. Revisá el pago en MercadoPago (orden N° ${orden.id}).`,
    );
  }

  /** Manda los correos. Un correo que falla no frena a los demás ni deshace nada. */
  async avisar(avisos: AvisosDeSena): Promise<void> {
    if (avisos.alCliente) {
      await this.enviar(avisos.alCliente, 'al cliente');
    }
    if (!avisos.alAdministrador) return;

    const administradores = await this.usuarios.listarAdministradoresActivos();
    if (administradores.length === 0) {
      this.logger.warn(
        'Hay un aviso sobre una seña para el Administrador, pero no hay ninguno con correo para recibirlo.',
      );
      return;
    }
    for (const administrador of administradores) {
      await this.enviar(
        avisos.alAdministrador(administrador),
        'al Administrador',
      );
    }
  }

  private alertaParaRevisar(pedido: Pedido, motivo: string): AvisosDeSena {
    const persona = pedido.cliente.persona;
    return {
      alCliente: null,
      alAdministrador: (administrador) =>
        plantillaSenaParaRevisar({
          para: administrador.email,
          nombre: administrador.nombre,
          numeroPedido: pedido.numeroPedido,
          cliente: `${persona.nombre} ${persona.apellido}`,
          telefono: persona.telefono,
          motivo,
        }),
    };
  }

  private async enviar(mensaje: MensajeCorreo, aQuien: string): Promise<void> {
    try {
      await this.correo.enviar(mensaje);
    } catch {
      // CorreoService ya registró el motivo.
      this.logger.warn(
        `No se pudo enviar el aviso de la seña ${aQuien}. El pedido ya quedó actualizado.`,
      );
    }
  }
}
