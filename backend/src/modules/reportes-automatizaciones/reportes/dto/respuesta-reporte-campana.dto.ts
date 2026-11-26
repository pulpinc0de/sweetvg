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
  /** Cuántos usaron el cupón en una compra válida. */
  usaronCupon: number;
  /** Lo que se cobró en las compras hechas con el cupón (ya descontado). */
  ventasConCupon: number;
  /** Lo que se descontó con los cupones. */
  descuentoOtorgado: number;
}

/** Cómo le fue a un porcentaje del cupón dentro de un grupo de clientes. */
export interface ComparacionDePorcentaje {
  porcentaje: number;
  /** "principal", "de prueba" o nulo si ya no se usa. */
  papel: string | null;
  contactados: number;
  usaronCupon: number;
  /** Usaron / contactados × 100, con un decimal; nula sin contactados. */
  tasaUso: number | null;
  ventasConCupon: number;
  descuentoOtorgado: number;
  /** Costo de lo vendido con el cupón, al costo que tenía cada producto el día de la venta. */
  costoVendido: number;
  /** Si algún producto vendido no tenía costo calculado (la ganancia puede ser menor). */
  costoIncompleto: boolean;
  /** Ventas con cupón menos su costo. */
  ganancia: number;
  /** Ganancia dividida por los contactados: compara porcentajes con grupos de distinto tamaño. */
  gananciaPorContactado: number | null;
}

/** La comparación de los porcentajes de un grupo y la recomendación del sistema. */
export interface ComparacionDeGrupo {
  segmento: string;
  etiqueta: string;
  porcentajes: ComparacionDePorcentaje[];
  /** El porcentaje que dejó más ganancia por contactado; nula si todavía no hay datos suficientes. */
  recomendacion: {
    porcentaje: number;
    /** Si el recomendado es hoy el de prueba (el Administrador puede pasarlo a principal). */
    cambiaElPrincipal: boolean;
    mensaje: string;
  } | null;
  /** Por qué todavía no hay recomendación. */
  aviso: string | null;
}

export interface ContactoDelReporte {
  cliente: string;
  segmento: string;
  /** "Nunca compró", "Ocasional" o "Frecuente". */
  segmentoEtiqueta: string;
  /** ISO. */
  fechaContacto: string;
  estado: string;
  estadoEtiqueta: string;
  /** ISO; nula si no volvió a comprar. */
  fechaReactivacion: string | null;
  /** El monto de la primera compra después del contacto; nulo si no volvió a comprar. */
  montoReactivacion: number | null;
  /** Nulo en los contactos anteriores al cupón. */
  cupon: {
    codigo: string;
    porcentaje: number;
    /** El número de la venta en la que lo usó; nulo si no lo usó. */
    numeroVenta: number | null;
    /** Lo que descontó; nulo si no lo usó. */
    descuento: number | null;
  } | null;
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
  /** Nunca compró, ocasional y frecuente (solo los que tienen contactos). */
  porSegmento: {
    segmento: string;
    etiqueta: string;
    efectividad: EfectividadCampana;
  }[];
  /** Los porcentajes del cupón de cada grupo, comparados, con la recomendación. */
  cupones: ComparacionDeGrupo[];
  /** Cuántos contactados por porcentaje hacen falta para recomendar. */
  minimoParaRecomendar: number;
  contactos: ContactoDelReporte[];
}
