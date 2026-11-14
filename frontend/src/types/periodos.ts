/** Lo que devuelve la API de períodos no laborables. Las reglas las decide el servidor. */

export interface PeriodoNoLaborable {
  id: string;
  /** `AAAA-MM-DD`. */
  fechaDesde: string;
  /** `AAAA-MM-DD`. */
  fechaHasta: string;
  motivo: string;
  terminado: boolean;
  /** Si no se puede eliminar, el motivo. */
  restriccionEliminar: string | null;
}

export interface PedidoAfectado {
  id: string;
  numeroPedido: number;
  cliente: string;
  telefono: string | null;
  email: string | null;
  fechaEntregaComprometida: string;
  estado: string;
  tipoPedido: string;
}

export interface PeriodoRegistrado {
  periodo: PeriodoNoLaborable;
  pedidosAfectados: PedidoAfectado[];
}

export interface DatosPeriodo {
  fechaDesde: string;
  fechaHasta: string;
  motivo: string;
}

/** Lo que ve la tienda: solo las fechas. */
export interface PeriodoCerrado {
  fechaDesde: string;
  fechaHasta: string;
}
