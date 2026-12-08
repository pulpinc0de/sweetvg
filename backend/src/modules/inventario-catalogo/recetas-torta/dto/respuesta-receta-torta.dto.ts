/** Un sabor o relleno, con un resumen de su receta por kilo. */
export interface OpcionConReceta {
  id: string;
  tipo: string;
  nombre: string;
  activo: boolean;
  /** Cuántos insumos lleva su receta por kilo; 0 si todavía no tiene. */
  cantidadDeInsumos: number;
}

/** Un insumo que se puede usar en la receta, con las unidades en que se puede indicar. */
export interface InsumoParaReceta {
  id: string;
  nombre: string;
  unidad: { id: string; sigla: string };
  unidadesPermitidas: { id: string; sigla: string }[];
}

/** La receta por kilo de un sabor o relleno, lista para editar. */
export interface RecetaTortaVista {
  opcion: { id: string; tipo: string; nombre: string; activo: boolean };
  insumos: {
    insumoId: string;
    nombre: string;
    cantidad: number;
    unidadMedidaId: string;
    sigla: string;
  }[];
  /** Los insumos activos, para elegir. */
  insumosDisponibles: InsumoParaReceta[];
}
