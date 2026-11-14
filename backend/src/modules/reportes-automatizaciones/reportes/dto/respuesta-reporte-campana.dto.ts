/** Indicadores de efectividad de un grupo de contactos (todos, o los de un tipo de mensaje). */
export interface EfectividadCampana {
  contactados: number;
  reactivados: number;
  noRespondieron: number;
  /** Todavía dentro del plazo de seguimiento, sin compra. */
  enSeguimiento: number;
  /** Reactivados / contactados × 100, con un decimal; nula si no hubo contactados. */
  tasaReactivacion: number | null;
  /** Lo que compraron los reactivados dentro del plazo de seguimiento. */
  ventasAtribuidas: number;
}

export interface ContactoDelReporte {
  cliente: string;
  tipoMensaje: string;
  tipoMensajeEtiqueta: string;
  /** ISO. */
  fechaContacto: string;
  estado: string;
  estadoEtiqueta: string;
  /** ISO; nula si no volvió a comprar. */
  fechaReactivacion: string | null;
  /** El monto de la primera compra después del contacto; nulo si no volvió a comprar. */
  montoReactivacion: number | null;
}

export interface EjecucionDelReporte {
  id: string;
  fechaEjecucion: string;
  umbralAplicadoDias: number;
}

export interface ReporteCampana {
  filtros: { desde: string; hasta: string; ejecucion: string };
  /** Falso si la campaña nunca se ejecutó (E2). */
  hayEjecuciones: boolean;
  ejecuciones: EjecucionDelReporte[];
  diasSeguimiento: number;
  resumen: EfectividadCampana;
  /** "Primera compra" (registrados sin compras) y "Volvió a comprar" (inactivos). */
  porTipo: {
    tipo: string;
    etiqueta: string;
    efectividad: EfectividadCampana;
  }[];
  contactos: ContactoDelReporte[];
}
