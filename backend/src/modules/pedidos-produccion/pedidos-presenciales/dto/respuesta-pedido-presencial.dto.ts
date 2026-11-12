import type { MedioPresencial } from '../../../punto-venta/pagos/cobros.calculos';
import type {
  EstimacionVista,
  OpcionesDeSolicitud,
} from '../../../tienda-online/solicitudes/dto/respuesta-solicitud.dto';

/** Las mismas opciones que la solicitud online, más lo propio del local. */
export interface OpcionesPedidoPresencial extends OpcionesDeSolicitud {
  /** El valor de la hora de trabajo vigente, para la estimación de la torta. */
  valorHora: number;
  mediosDePago: { valor: MedioPresencial; etiqueta: string }[];
}

/** El precio completo del pedido, calculado por el servidor. */
export interface PresupuestoPresencial extends EstimacionVista {
  /** Horas de trabajo por el valor de la hora. */
  manoObra: number;
  /** Diseño + insumos especiales + mano de obra. */
  subtotalEstimacion: number;
  total: number;
  sena: number;
  saldo: number;
  porcentajeSena: number;
  valorHora: number;
}

/** La carga de la semana de retiro. La capacidad es informativa: nunca bloquea un pedido. */
export interface CapacidadDeLaSemana {
  /** Lunes y domingo de la semana, `AAAA-MM-DD`. */
  desde: string;
  hasta: string;
  /** Pedidos que ya se retiran esa semana (sin contar los cancelados). */
  pedidos: number;
  capacidadMaxima: number;
  /** Si con un pedido más se llega al porcentaje de alerta. */
  alerta: boolean;
  mensaje: string | null;
}

export interface PedidoPresencialRegistrado {
  pedidoId: string;
  numeroPedido: number;
  total: number;
  sena: number;
  saldo: number;
  cobro: {
    medioPago: MedioPresencial;
    monto: number;
    montoRecibido: number | null;
    vuelto: number;
    comprobante: string | null;
  };
}
