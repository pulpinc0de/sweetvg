export type TipoProducto = "Elaborado" | "Compuesto";

export interface ProductoResumen {
  id: string;
  nombre: string;
  categoria: { id: string; nombre: string };
  tipoProducto: TipoProducto;
  vendeEnVidriera: boolean;
  vendeEnMesaDulce: boolean;
  presentaciones: { nombre: string; precioVenta: number }[];
  activo: boolean;
}

export interface FiltrosProductos {
  busqueda: string;
  categoriaId: string;
  estado: "" | "Activo" | "Inactivo";
  pagina: number;
}

export interface DesgloseCosto {
  ingredientes: number;
  manoDeObra: number;
  componentes: number;
  indirectos: number;
  total: number;
  unidadesRinde: number;
  porUnidadBase: number;
}

export interface PresentacionCosteada {
  id: string | null;
  nombre: string;
  unidadesBase: number;
  costo: number | null;
  precioBase: number | null;
  precioVenta: number | null;
  margenReal: number | null;
  debajoDelCosto: boolean;
}

/** Lo calcula siempre el servidor. */
export interface CostosCalculados {
  costo: DesgloseCosto | null;
  presentaciones: PresentacionCosteada[];
  faltantes: string[];
  advertencias: string[];
}

export interface InsumoDeEscalaFicha {
  insumo: { id: string; nombre: string; activo: boolean };
  cantidad: number;
  unidad: { id: string; sigla: string };
}

export interface ProductoFicha extends ProductoResumen {
  descripcion: string | null;
  imagenes: { ruta: string; url: string }[];
  unidadBase: string;
  escalaMaximaMesaDulce: number;
  porcentajeGastosIndirectos: number;
  porcentajeMargen: number;
  descripcionElaboracion: string | null;
  escalas: {
    unidadesRinde: number;
    tiempoElaboracionHoras: number;
    esReferencia: boolean;
    insumos: InsumoDeEscalaFicha[];
  }[];
  componentes: {
    producto: { id: string; nombre: string; activo: boolean; unidadBase: string };
    cantidad: number;
  }[];
  insumosAdicionales: InsumoDeEscalaFicha[];
  costos: CostosCalculados;
  restricciones: {
    modificar: string | null;
    desactivar: string | null;
    reactivar: string | null;
    agregarImagen: string | null;
  };
}

export interface ProductoGuardado extends ProductoFicha {
  advertencias: string[];
}

export interface OpcionesDeProducto {
  categorias: { id: string; nombre: string }[];
  insumos: {
    id: string;
    nombre: string;
    unidad: { id: string; sigla: string };
    unidadesPermitidas: { id: string; sigla: string }[];
    precioVigente: number | null;
  }[];
  productosParaComponer: { id: string; nombre: string; unidadBase: string }[];
  costoManoObraHora: number;
  escalaMaximaMesaDulcePorDefecto: number;
}

export interface InsumoDeEscala {
  insumoId: string;
  cantidad: number;
  unidadMedidaId: string;
}

/** Lo que se envía para calcular, registrar o modificar un producto. */
export interface DefinicionProducto {
  nombre: string;
  descripcion?: string;
  categoriaId: string;
  tipoProducto: TipoProducto;
  vendeEnVidriera: boolean;
  vendeEnMesaDulce: boolean;
  unidadBase: string;
  escalaMaximaMesaDulce?: number;
  porcentajeGastosIndirectos: number;
  porcentajeMargen: number;
  presentaciones: { id?: string; nombre: string; unidadesBase: number; precioVenta?: number }[];
  descripcionElaboracion?: string;
  escalas?: {
    unidadesRinde: number;
    tiempoElaboracionHoras: number;
    esReferencia: boolean;
    insumos: InsumoDeEscala[];
  }[];
  componentes?: { productoId: string; cantidad: number }[];
  insumosAdicionales?: InsumoDeEscala[];
}

export interface PrecioActualizado {
  producto: string;
  presentacion: string;
  precioActual: number;
  precioNuevo: number;
  costo: number | null;
  margenResultante: number | null;
  debajoDelCosto: boolean;
}

export interface VistaPreviaDePrecios {
  porcentaje: number;
  redondeo: number;
  precios: PrecioActualizado[];
}

export interface DatosActualizacionDePrecios {
  categoriaId?: string;
  porcentaje: number;
}

/** Una categoría del catálogo, con cuántos productos tiene (activos o no). */
export interface CategoriaProducto {
  id: string;
  nombre: string;
  descripcion: string | null;
  cantidadProductos: number;
}

export interface DatosCategoria {
  nombre: string;
  descripcion: string;
}
