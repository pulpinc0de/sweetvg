import type { DatosDeEstimacion, Estimacion, OpcionesDeSolicitud } from "./solicitudes";

export type MedioPresencial = "Efectivo" | "Transferencia" | "QR";

export interface OpcionesPedidoPresencial extends OpcionesDeSolicitud {
  valorHora: number;
  mediosDePago: { valor: MedioPresencial; etiqueta: string }[];
}

/** Lo que carga el operador para estimar la torta (todo opcional: el servidor exige lo que corresponde). */
export interface CostosDeLaTorta {
  costoDiseno?: number;
  descripcionInsumosEspeciales?: string;
  montoInsumosEspeciales?: number;
  horasManoObra?: number;
}

export type DatosDePresupuesto = DatosDeEstimacion & CostosDeLaTorta;

/** El precio completo, calculado por el servidor. */
export interface PresupuestoPresencial extends Estimacion {
  manoObra: number;
  subtotalEstimacion: number;
  total: number;
  sena: number;
  saldo: number;
  porcentajeSena: number;
  valorHora: number;
}

export interface CapacidadDeLaSemana {
  desde: string;
  hasta: string;
  pedidos: number;
  capacidadMaxima: number;
  alerta: boolean;
  mensaje: string | null;
}

export interface DatosDeCobro {
  medioPago: MedioPresencial;
  montoRecibido?: number;
  comprobante?: string;
}

export interface DatosPedidoPresencial extends DatosDePresupuesto {
  clienteId: string;
  fecha: string;
  hora: string;
  tematica?: string;
  dedicatoria?: string;
  montoSenaInformado: number;
  cobro: DatosDeCobro;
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

/** Qué corresponde cobrar ahora en el mostrador (seña o saldo), según el servidor. */
export interface EstadoDeCobro {
  pedidoId: string;
  numeroPedido: number;
  estadoPedido: string;
  montoTotal: number;
  montoAbonado: number;
  saldoPendiente: number;
  cobro: { tipo: "Sena" | "Saldo"; etiqueta: string; monto: number } | null;
  motivoSinCobro: string | null;
}

export interface ReciboDeCobro {
  pagoId: string;
  numeroPedido: number;
  tipo: "Sena" | "Saldo";
  tipoEtiqueta: string;
  monto: number;
  medioPago: MedioPresencial;
  montoRecibido: number | null;
  vuelto: number;
  comprobante: string | null;
  fechaHora: string;
  montoAbonado: number;
  saldoPendiente: number;
  estadoPedido: string;
}
