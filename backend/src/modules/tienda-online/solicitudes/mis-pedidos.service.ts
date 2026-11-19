import { Injectable } from '@nestjs/common';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { formatearMonto } from '../../../common/utils/dinero';
import { formatearFechaHora } from '../../../common/utils/fechas';
import { AVISO_SENA_NO_REINTEGRABLE } from '../../../integraciones/correo/plantillas/sena-pedido.plantilla';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import {
  calcularFechaLimiteCancelacion,
  calcularMontoAbonado,
  calcularSaldoPendiente,
  textoDePlazo,
} from '../../pedidos-produccion/pedidos/pedidos.calculos';
import { ETIQUETAS_ESTADO_PEDIDO } from '../../pedidos-produccion/pedidos/pedidos.opciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import {
  EstadoPago,
  TipoPago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { CarritoService } from '../carrito/carrito.service';
import { ComprasService } from '../compras/compras.service';
import type { SolicitudVista } from './dto/respuesta-solicitud.dto';
import { DesistirPedidoService } from '../pagos-online/desistir-pedido.service';
import {
  compararFechas,
  OrdenPorFecha,
  SentidoDeOrden,
} from '../../../common/utils/orden-por-fecha';
import { SolicitudesService } from './solicitudes.service';

/** La seña de un pedido que el negocio confirmó, con lo que hace falta para pagarla. */
export interface SenaPropia {
  monto: number;
  /** Hasta cuándo se puede pagar; pasado ese momento el pedido se cancela. */
  fechaLimite: Date | null;
  /** Se puede iniciar el pago ahora: espera la seña, está en plazo y no hay un pago en curso. */
  puedePagar: boolean;
  /** Hay un pago en curso esperando la confirmación de la billetera virtual. */
  esperandoConfirmacion: boolean;
  /** El aviso que el cliente tiene que ver antes de pagar. */
  aviso: string;
}

/** Cancelar el pedido es posible ahora, y esto es lo que se le explica antes de confirmar. */
export interface CancelacionPropia {
  aviso: string;
}

/** Una fila de "Mis Pedidos": una solicitud, un pedido confirmado o una compra, lista para mostrar. */
export interface PedidoPropio {
  tipo: 'Solicitud' | 'Pedido' | 'Compra';
  id: string;
  numero: number;
  /** Por ejemplo "Torta personalizada" o "Compra estándar". */
  tipoEtiqueta: string;
  /** Cuándo se hizo: la solicitud, el pedido o la compra. */
  fechaCompra: Date;
  fechaRetiro: Date | null;
  /** Null mientras el monto no está definido (una solicitud sin confirmar). */
  montoTotal: number | null;
  montoAbonado: number;
  estado: string;
  estadoEtiqueta: string;
  /** Lo que hay que saber de su estado, en lenguaje natural. */
  mensaje: string | null;
  /** Una solicitud vencida que todavía no se reenvió se puede reenviar. */
  puedeReenviar: boolean;
  /** Si ya se reenvió, la solicitud nueva. */
  reenviadaComo: { id: string; numero: number } | null;
  /** Lo que falta pagar; solo en los pedidos confirmados. */
  saldoPendiente: number | null;
  /** Hasta cuándo se puede cancelar; nulo mientras no se acreditó la seña. */
  fechaLimiteCancelacion: Date | null;
  /** Solo en los pedidos confirmados que esperan la seña. */
  sena: SenaPropia | null;
  /** Presente solo si el cliente puede cancelar el pedido ahora: sin pagar la seña o dentro del plazo. */
  cancelacion: CancelacionPropia | null;
}

/** Lo que se le dice al cliente que desiste antes de pagar la seña. */
const AVISO_CANCELACION_SIN_CARGO =
  'Todavía no pagaste la seña, así que el pedido se cancela sin ningún cargo. Para volver a pedirlo tendrías que enviar una solicitud nueva.';

const ETIQUETAS_ESTADO_SOLICITUD: Record<string, string> = {
  Pendiente: 'Pendiente',
  Confirmada: 'Confirmada',
  Rechazada: 'Rechazada',
  Vencida: 'Vencida',
};

/**
 * Los pedidos y compras del cliente en un solo listado, ordenado por fecha de compra o de retiro
 * (lo más reciente primero). Cada
 * estado trae el mensaje que corresponde: lo que hay que decirle al cliente lo decide el servidor.
 */
@Injectable()
export class MisPedidosService {
  constructor(
    private readonly solicitudes: SolicitudesService,
    private readonly compras: ComprasService,
    private readonly carrito: CarritoService,
    private readonly pedidos: PedidosService,
    private readonly configuracion: ConfiguracionService,
    private readonly desistir: DesistirPedidoService,
  ) {}

  async listar(
    usuarioId: string,
    orden: OrdenPorFecha = OrdenPorFecha.Compra,
    sentido: SentidoDeOrden = SentidoDeOrden.Reciente,
  ): Promise<PedidoPropio[]> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const [solicitudes, compras, pedidos, config] = await Promise.all([
      this.solicitudes.listarPropias(usuarioId),
      this.compras.pendientesDeRetiro(usuarioId),
      this.pedidos.listarDelCliente(cliente.id),
      this.configuracion.obtener(),
    ]);
    // Una solicitud confirmada ya es un pedido: se muestra una sola vez, como pedido.
    const confirmadas = new Set(pedidos.map((p) => p.solicitud?.id));
    const ahora = new Date();

    const filas: PedidoPropio[] = [
      ...solicitudes
        .filter((s) => !confirmadas.has(s.id))
        .map((s) => this.deSolicitud(s)),
      // Los entregados pasan al historial.
      ...pedidos
        .filter((p) => p.estado.nombre !== NombreEstadoPedido.Entregado)
        .map((p) => this.dePedido(p, config.minutosEsperaPago, ahora)),
      ...compras.map((c): PedidoPropio => ({
        tipo: 'Compra',
        id: c.id,
        numero: c.numeroVenta,
        tipoEtiqueta: 'Compra estándar',
        fechaCompra: c.fechaHora,
        fechaRetiro: c.fechaHoraRetiro,
        montoTotal: c.montoTotal,
        montoAbonado: c.montoTotal,
        estado: 'PagadoPendienteDeRetiro',
        estadoEtiqueta: 'Pagada, pendiente de retiro',
        mensaje: c.fechaHoraRetiro
          ? `Retirala en el local el ${formatearFechaHora(c.fechaHoraRetiro)} hs.`
          : null,
        puedeReenviar: false,
        reenviadaComo: null,
        saldoPendiente: null,
        fechaLimiteCancelacion: null,
        sena: null,
        cancelacion: null,
      })),
    ];
    // Lo más reciente (o lo más antiguo) primero; lo que no tiene fecha, al final.
    const fechaDe = (fila: PedidoPropio) =>
      orden === OrdenPorFecha.Retiro ? fila.fechaRetiro : fila.fechaCompra;
    return filas.sort((a, b) =>
      compararFechas(fechaDe(a), fechaDe(b), sentido),
    );
  }

  /** Un pedido propio con todo lo que hace falta para pagar su seña o ver su estado. */
  async verPedido(usuarioId: string, pedidoId: string): Promise<PedidoPropio> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const pedido = await this.pedidos.buscarDelCliente(pedidoId, cliente.id);
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }
    const config = await this.configuracion.obtener();
    return this.dePedido(pedido, config.minutosEsperaPago, new Date());
  }

  /** El cliente cancela su pedido. Devuelve el pedido como quedó. */
  async cancelarPedido(
    usuarioId: string,
    pedidoId: string,
    estadoVisto: NombreEstadoPedido,
  ): Promise<PedidoPropio> {
    await this.desistir.desistir(usuarioId, pedidoId, estadoVisto);
    return this.verPedido(usuarioId, pedidoId);
  }

  private dePedido(
    pedido: Pedido,
    minutosEsperaPago: number,
    ahora: Date,
  ): PedidoPropio {
    const estado = pedido.estado.nombre;
    const saldoPendiente = calcularSaldoPendiente(
      pedido.montoTotal,
      pedido.pagos,
    );
    const fechaLimiteCancelacion = calcularFechaLimiteCancelacion(
      pedido.plazoCancelacionHoras,
      pedido.fechaAcreditacionSena,
    );

    const pagoEnCurso = pedido.pagos.find(
      (p) =>
        p.tipo === TipoPago.Sena &&
        p.estado === EstadoPago.PendienteConfirmacion,
    );
    const esperandoConfirmacion =
      pagoEnCurso !== undefined &&
      ahora.getTime() <
        pagoEnCurso.fechaHora.getTime() + minutosEsperaPago * 60_000;
    const enPlazo =
      pedido.fechaLimiteSena !== null && ahora < pedido.fechaLimiteSena;

    return {
      tipo: 'Pedido',
      id: pedido.id,
      numero: pedido.numeroPedido,
      tipoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
      fechaCompra: pedido.fechaPedido,
      fechaRetiro: pedido.fechaEntregaComprometida,
      montoTotal: pedido.montoTotal,
      montoAbonado: calcularMontoAbonado(pedido.pagos),
      estado,
      estadoEtiqueta: ETIQUETAS_ESTADO_PEDIDO[estado],
      mensaje: this.mensajeDePedido(
        pedido,
        saldoPendiente,
        fechaLimiteCancelacion,
        ahora,
      ),
      puedeReenviar: false,
      reenviadaComo: null,
      saldoPendiente,
      fechaLimiteCancelacion,
      sena:
        estado === NombreEstadoPedido.PendienteDeSena
          ? {
              monto: pedido.montoSena,
              fechaLimite: pedido.fechaLimiteSena,
              puedePagar: enPlazo && !esperandoConfirmacion,
              esperandoConfirmacion,
              aviso: AVISO_SENA_NO_REINTEGRABLE,
            }
          : null,
      cancelacion: this.cancelacionDe(pedido, fechaLimiteCancelacion, ahora),
    };
  }

  /** Cuándo el cliente puede cancelar y qué se le avisa: el servidor decide, igual que al cancelar. */
  private cancelacionDe(
    pedido: Pedido,
    fechaLimiteCancelacion: Date | null,
    ahora: Date,
  ): CancelacionPropia | null {
    switch (pedido.estado.nombre) {
      case NombreEstadoPedido.PendienteDeSena:
        return { aviso: AVISO_CANCELACION_SIN_CARGO };
      case NombreEstadoPedido.Senado:
        return fechaLimiteCancelacion && ahora < fechaLimiteCancelacion
          ? {
              aviso: `La seña de ${formatearMonto(calcularMontoAbonado(pedido.pagos))} que pagaste no será reintegrada. Para volver a pedirlo tendrías que enviar una solicitud nueva.`,
            }
          : null;
      default:
        return null;
    }
  }

  private mensajeDePedido(
    pedido: Pedido,
    saldoPendiente: number,
    fechaLimiteCancelacion: Date | null,
    ahora: Date,
  ): string | null {
    switch (pedido.estado.nombre) {
      case NombreEstadoPedido.PendienteDeSena: {
        // El plazo para cancelar se informa antes de pagar: es el que quedó guardado en el pedido.
        const plazo = `Una vez acreditada la seña, tenés ${textoDePlazo(pedido.plazoCancelacionHoras)} para cancelar, si el pedido todavía no entró en producción.`;
        return pedido.fechaLimiteSena
          ? `Confirmamos tu pedido. Pagá la seña de ${formatearMonto(pedido.montoSena)} antes del ${formatearFechaHora(pedido.fechaLimiteSena)} hs; si no, se cancela. ${plazo}`
          : `Confirmamos tu pedido. Pagá la seña de ${formatearMonto(pedido.montoSena)} para reservarlo. ${plazo}`;
      }
      case NombreEstadoPedido.Senado:
        return fechaLimiteCancelacion && fechaLimiteCancelacion > ahora
          ? `Recibimos tu seña. Podés cancelar el pedido hasta el ${formatearFechaHora(fechaLimiteCancelacion)} hs. ${AVISO_SENA_NO_REINTEGRABLE}`
          : 'Recibimos tu seña.';
      case NombreEstadoPedido.EnProduccion:
        return 'Estamos preparando tu pedido.';
      case NombreEstadoPedido.ListoParaEntrega:
        return `Tu pedido está listo. Retiralo en el local y abonás el saldo de ${formatearMonto(saldoPendiente)}.`;
      case NombreEstadoPedido.Cancelado:
        return pedido.motivoCancelacion;
      default:
        return null;
    }
  }

  private deSolicitud(solicitud: SolicitudVista): PedidoPropio {
    return {
      tipo: 'Solicitud',
      id: solicitud.id,
      numero: solicitud.numeroSolicitud,
      tipoEtiqueta: solicitud.tipoPedidoEtiqueta,
      fechaCompra: solicitud.fechaSolicitud,
      fechaRetiro: solicitud.fechaRetiroSolicitada,
      // El monto se define cuando el negocio la confirma.
      montoTotal:
        solicitud.estado === 'Confirmada'
          ? solicitud.estimacion.totalEstimado
          : null,
      montoAbonado: 0,
      estado: solicitud.estado,
      estadoEtiqueta:
        ETIQUETAS_ESTADO_SOLICITUD[solicitud.estado] ?? solicitud.estado,
      mensaje: this.mensajeDeSolicitud(solicitud),
      puedeReenviar: solicitud.puedeReenviar,
      reenviadaComo: solicitud.reenviadaComo,
      saldoPendiente: null,
      fechaLimiteCancelacion: null,
      sena: null,
      cancelacion: null,
    };
  }

  private mensajeDeSolicitud(solicitud: SolicitudVista): string | null {
    switch (solicitud.estado) {
      case 'Pendiente':
        return `En revisión por el negocio. Respuesta estimada antes del ${formatearFechaHora(solicitud.fechaLimiteRespuesta)} hs.`;
      case 'Vencida':
        return solicitud.reenviadaComo
          ? `No pudimos responderla a tiempo. Ya la reenviaste: es la solicitud N° ${solicitud.reenviadaComo.numero}.`
          : 'No pudimos responderla a tiempo. Podés reenviarla con los mismos datos.';
      case 'Rechazada':
        return [solicitud.motivoRechazo, solicitud.mensajeRechazo]
          .filter(Boolean)
          .join('. ');
      case 'Confirmada':
        return 'El negocio confirmó tu solicitud.';
      default:
        return null;
    }
  }
}
