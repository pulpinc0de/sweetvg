/** Un período no laborable como lo ve el Administrador. */
export interface PeriodoNoLaborableVista {
  id: string;
  /** `AAAA-MM-DD`. */
  fechaDesde: string;
  /** `AAAA-MM-DD`. */
  fechaHasta: string;
  motivo: string;
  /** Si ya terminó: queda como historial. */
  terminado: boolean;
  /** Solo se elimina si todavía no empezó. Si no se puede, el motivo. */
  restriccionEliminar: string | null;
}

/** Un pedido activo que se retira dentro del período: hay que hablar con el cliente. */
export interface PedidoAfectado {
  id: string;
  numeroPedido: number;
  cliente: string;
  telefono: string | null;
  email: string | null;
  /** ISO 8601. */
  fechaEntregaComprometida: string;
  estado: string;
  tipoPedido: string;
}

export interface PeriodoRegistrado {
  periodo: PeriodoNoLaborableVista;
  pedidosAfectados: PedidoAfectado[];
}

/** Lo que ve la tienda: solo las fechas, sin el motivo (puede ser personal). */
export interface PeriodoCerrado {
  fechaDesde: string;
  fechaHasta: string;
}
