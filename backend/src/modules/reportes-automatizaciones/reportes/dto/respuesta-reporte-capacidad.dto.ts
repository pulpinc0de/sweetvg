/** Cómo está la ocupación de la semana respecto de la capacidad máxima configurada. */
export const NivelCapacidad = {
  /** Por debajo del umbral de alerta. */
  Normal: 'Normal',
  /** Desde el umbral de alerta hasta el 100 % (amarillo). */
  Alerta: 'Alerta',
  /** Más del 100 % (rojo). */
  Excedida: 'Excedida',
  /** No hay capacidad máxima configurada. */
  NoConfigurada: 'NoConfigurada',
} as const;
export type NivelCapacidad =
  (typeof NivelCapacidad)[keyof typeof NivelCapacidad];

export interface IndicadorCapacidad {
  /** Pedidos comprometidos en la semana: todos los no cancelados que se retiran en ella. */
  pedidos: number;
  capacidadMaxima: number | null;
  /** Ocupación con un decimal; nulo si no hay capacidad configurada. */
  porcentaje: number | null;
  porcentajeAlerta: number;
  nivel: NivelCapacidad;
  mensaje: string;
}

export interface SemanaDelReporte {
  /** Lunes, `AAAA-MM-DD`. */
  desde: string;
  /** Domingo, `AAAA-MM-DD`. */
  hasta: string;
  esLaActual: boolean;
}

export interface PedidoDelReporte {
  id: string;
  numero: number;
  cliente: string;
  /** Fecha y hora de retiro comprometida (ISO). */
  fechaEntrega: string;
  estado: string;
  estadoEtiqueta: string;
  /** Qué hay que preparar, en una línea. */
  descripcion: string;
  montoTotal: number;
}

export interface FiltrosReporteCapacidad {
  estado: string;
  cliente: string;
  incluirTerminados: boolean;
}

export interface ReporteCapacidad {
  semana: SemanaDelReporte;
  filtros: FiltrosReporteCapacidad;
  capacidad: IndicadorCapacidad;
  pedidos: PedidoDelReporte[];
  totales: { cantidad: number; montoTotal: number };
  /** Cuántos de los pedidos listados se retiran cada día, de lunes a domingo. */
  porDia: { fecha: string; cantidad: number }[];
}
