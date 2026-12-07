/** Lo que dejó un período: lo vendido, lo que costó elaborarlo y lo comprado de insumos. */
export interface ResultadoDelPeriodo {
  vendido: number;
  /** Lo vendido sin costo registrado: no entra en el costo, la ganancia ni el margen. */
  sinCosto: number;
  costo: number;
  ganancia: number;
  /** Porcentaje sobre lo vendido con costo; nulo si no hay nada con costo. */
  margen: number | null;
  /** Lo pagado por los lotes de insumos ingresados en el período. */
  /** Nulo al ver solo una parte: las compras no se pueden repartir. */
  comprasInsumos: number | null;
}

export interface MesDeRentabilidad extends ResultadoDelPeriodo {
  /** `AAAA-MM`. */
  mes: string;
  /** "dic 26". */
  etiqueta: string;
}

export interface EvolucionRentabilidad {
  meses: MesDeRentabilidad[];
  total: ResultadoDelPeriodo;
  /** Aviso sobre las tortas personalizadas, si hubo alguna: su costo es parcial. */
  avisoTortas: string | null;
}
