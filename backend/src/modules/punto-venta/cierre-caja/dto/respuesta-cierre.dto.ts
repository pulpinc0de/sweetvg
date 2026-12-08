/** Los totales de un cierre, ya registrado o por registrar. */
export interface ResumenDeCaja {
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** Si incluye cobros de días anteriores que quedaron sin cerrar, desde qué día (`AAAA-MM-DD`). */
  desde: string | null;
  totalEfectivo: number;
  totalTransferencia: number;
  totalQR: number;
  totalDescuentos: number;
  totalGeneral: number;
  conceptos: { nombre: string; cantidad: number; monto: number }[];
  cantidadCobros: number;
  /** Lo cobrado online (billetera virtual) en el mismo período. Se informa: no integra el cierre. */
  totalOnline: number;
}

export interface CierreRegistrado extends ResumenDeCaja {
  id: string;
  /** `HH:mm`. */
  hora: string;
  realizadoPor: string;
}

/** Cómo está la caja de hoy: todavía abierta (con lo que se va a cerrar) o ya cerrada. */
export type EstadoDeLaCaja =
  | { cerrado: false; resumen: ResumenDeCaja }
  | { cerrado: true; cierre: CierreRegistrado };
