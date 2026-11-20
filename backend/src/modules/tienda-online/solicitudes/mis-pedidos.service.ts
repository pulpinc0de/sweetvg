import { Injectable } from '@nestjs/common';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { formatearMonto } from '../../../common/utils/dinero';
import { formatearFechaHora, horaLocal } from '../../../common/utils/fechas';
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
import { describirPedido } from '../../pedidos-produccion/pedidos/descripcion-pedido';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import {
  EstadoPago,
  TipoPago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { CarritoService } from '../carrito/carrito.service';
import { ComprasService } from '../compras/compras.service';
import { DesistirPedidoService } from '../pagos-online/desistir-pedido.service';
import {
  compararFechas,
  OrdenPorFecha,
  SentidoDeOrden,
} from '../../../common/utils/orden-por-fecha';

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

/** El saldo de un pedido listo para retirar, que el cliente puede pagar online. */
export interface SaldoPropio {
  monto: number;
  /** Se puede iniciar el pago ahora: no hay otro pago en curso. */
  puedePagar: boolean;
  /** Hay un pago del saldo esperando la confirmación de la billetera virtual. */
  esperandoConfirmacion: boolean;
}

/** Cancelar el pedido es posible ahora, y esto es lo que se le explica antes de confirmar. */
export interface CancelacionPropia {
  aviso: string;
}

/** Una fila de "Mis Pedidos": un pedido personalizado o una compra, lista para mostrar. */
export interface PedidoPropio {
  tipo: 'Pedido' | 'Compra';
  id: string;
  numero: number;
  /** Por ejemplo "Torta personalizada" o "Compra estándar". */
  tipoEtiqueta: string;
  /** Qué se pidió, en una línea (cubierta, peso, sabores y rellenos, mesa dulce); solo en el detalle de un pedido. */
  descripcion: string | null;
  /** Cuándo se hizo el pedido o la compra. */
  fechaCompra: Date;
  fechaRetiro: Date | null;
  montoTotal: number;
  montoAbonado: number;
  estado: string;
  estadoEtiqueta: string;
  /** Lo que hay que saber de su estado, en lenguaje natural. */
  mensaje: string | null;
  /** Lo que falta pagar; solo en los pedidos. */
  saldoPendiente: number | null;
  /** Hasta cuándo se puede cancelar; nulo mientras no se acreditó la seña. */
  fechaLimiteCancelacion: Date | null;
  /** Solo en los pedidos que esperan la seña. */
  sena: SenaPropia | null;
  /** Solo en los pedidos listos para retirar a los que les queda saldo: se puede pagar online. */
  saldo: SaldoPropio | null;
  /** Presente solo si el cliente puede cancelar el pedido ahora: sin pagar la seña o dentro del plazo. */
  cancelacion: CancelacionPropia | null;
}

/** Lo que se le dice al cliente que desiste antes de pagar la seña. */
const AVISO_CANCELACION_SIN_CARGO =
  'Todavía no pagaste la seña, así que el pedido se cancela sin ningún cargo. Para volver a pedirlo tendrías que hacer un pedido nuevo.';

/** Cómo se muestra el pedido que el cliente compró y todavía está pagando. */
const ETIQUETA_APARTADO = 'Esperando el pago de la seña';

/** El pedido que el cliente compró en la tienda y todavía no tiene la seña acreditada. */
const esApartado = (pedido: Pedido) =>
  pedido.estado.nombre === NombreEstadoPedido.PendienteDeSena &&
  pedido.solicitud === null;

/**
 * Los pedidos y compras del cliente en un solo listado, ordenado por fecha de compra o de retiro
 * (lo más reciente primero). Cada
 * estado trae el mensaje que corresponde: lo que hay que decirle al cliente lo decide el servidor.
 */
@Injectable()
export class MisPedidosService {
  constructor(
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
    const [compras, pedidos, config] = await Promise.all([
      this.compras.pendientesDeRetiro(usuarioId),
      this.pedidos.listarDelCliente(cliente.id),
      this.configuracion.obtener(),
    ]);
    const ahora = new Date();

    const filas: PedidoPropio[] = [
      // Los entregados pasan al historial.
      ...pedidos
        .filter((p) => p.estado.nombre !== NombreEstadoPedido.Entregado)
        .map((p) => this.dePedido(p, config.minutosEsperaPago, ahora)),
      ...compras.map((c): PedidoPropio => ({
        tipo: 'Compra',
        id: c.id,
        numero: c.numeroVenta,
        tipoEtiqueta: 'Compra estándar',
        descripcion: null,
        fechaCompra: c.fechaHora,
        fechaRetiro: c.fechaHoraRetiro,
        montoTotal: c.montoTotal,
        montoAbonado: c.montoTotal,
        estado: 'PagadoPendienteDeRetiro',
        estadoEtiqueta: 'Pagada, pendiente de retiro',
        mensaje: c.fechaHoraRetiro
          ? `Retirala en el local el ${formatearFechaHora(c.fechaHoraRetiro)} hs.`
          : null,
        saldoPendiente: null,
        fechaLimiteCancelacion: null,
        sena: null,
        saldo: null,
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

    // Un pago online en curso, mientras dura la espera de su confirmación.
    const esperando = (tipo: TipoPago) => {
      const enCurso = pedido.pagos.find(
        (p) => p.tipo === tipo && p.estado === EstadoPago.PendienteConfirmacion,
      );
      return (
        enCurso !== undefined &&
        ahora.getTime() <
          enCurso.fechaHora.getTime() + minutosEsperaPago * 60_000
      );
    };
    const esperandoConfirmacion = esperando(TipoPago.Sena);
    const esperandoSaldo = esperando(TipoPago.Saldo);
    const enPlazo =
      pedido.fechaLimiteSena !== null && ahora < pedido.fechaLimiteSena;

    return {
      tipo: 'Pedido',
      id: pedido.id,
      numero: pedido.numeroPedido,
      tipoEtiqueta: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
      // En el listado no se cargan los pisos ni la mesa dulce: la descripción va en el detalle.
      descripcion:
        pedido.pisos && pedido.detalles
          ? describirPedido(pedido) || null
          : null,
      fechaCompra: pedido.fechaPedido,
      fechaRetiro: pedido.fechaEntregaComprometida,
      montoTotal: pedido.montoTotal,
      montoAbonado: calcularMontoAbonado(pedido.pagos),
      estado,
      estadoEtiqueta: esApartado(pedido)
        ? ETIQUETA_APARTADO
        : ETIQUETAS_ESTADO_PEDIDO[estado],
      mensaje: esApartado(pedido)
        ? this.mensajeDeApartado(pedido, esperandoConfirmacion)
        : this.mensajeDePedido(
            pedido,
            saldoPendiente,
            fechaLimiteCancelacion,
            ahora,
            esperandoSaldo,
          ),
      saldoPendiente,
      // Solo mientras todavía se puede cancelar: señado y dentro del plazo. Uno en producción,
      // listo o entregado ya no se cancela.
      fechaLimiteCancelacion:
        estado === NombreEstadoPedido.Senado &&
        fechaLimiteCancelacion !== null &&
        ahora < fechaLimiteCancelacion
          ? fechaLimiteCancelacion
          : null,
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
      saldo:
        estado === NombreEstadoPedido.ListoParaEntrega && saldoPendiente > 0
          ? {
              monto: saldoPendiente,
              puedePagar: !esperandoSaldo,
              esperandoConfirmacion: esperandoSaldo,
            }
          : null,
      // Lo que todavía se está pagando no se cancela: si no se paga, se descarta solo.
      cancelacion: esApartado(pedido)
        ? null
        : this.cancelacionDe(pedido, fechaLimiteCancelacion, ahora),
    };
  }

  /** El pedido que el cliente compró y todavía no tiene la seña acreditada. */
  private mensajeDeApartado(
    pedido: Pedido,
    esperandoConfirmacion: boolean,
  ): string {
    if (esperandoConfirmacion) {
      return 'Estamos confirmando tu pago. En cuanto se acredite la seña, tu pedido queda confirmado.';
    }
    return pedido.fechaLimiteSena
      ? `El pago de la seña no se completó. Podés intentarlo de nuevo hasta las ${horaLocal(pedido.fechaLimiteSena).slice(0, 5)} hs; si no, el pedido se descarta.`
      : 'El pago de la seña no se completó. Podés intentarlo de nuevo.';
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
              aviso: `La seña de ${formatearMonto(calcularMontoAbonado(pedido.pagos))} que pagaste no será reintegrada. Para volver a pedirlo tendrías que hacer un pedido nuevo.`,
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
    esperandoSaldo: boolean,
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
        if (saldoPendiente <= 0) {
          return 'Tu pedido está listo y ya está pago. Retiralo en el local.';
        }
        return esperandoSaldo
          ? 'Tu pedido está listo. Estamos confirmando el pago del saldo.'
          : `Tu pedido está listo. Podés pagar el saldo de ${formatearMonto(saldoPendiente)} online o al retirarlo en el local.`;
      case NombreEstadoPedido.Cancelado:
        return pedido.motivoCancelacion;
      default:
        return null;
    }
  }
}
