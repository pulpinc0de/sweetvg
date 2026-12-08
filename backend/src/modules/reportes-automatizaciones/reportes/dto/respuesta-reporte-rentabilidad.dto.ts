/**
 * Rentabilidad de un grupo (presentación, producto, categoría o el total). El margen es sobre
 * ventas: ganancia dividida por los ingresos que tienen costo registrado.
 */
export interface Rentabilidad {
  unidades: number;
  /** Todo lo vendido, tenga o no costo registrado. */
  ingresos: number;
  /** Los ingresos de lo que se vendió sin costo registrado a la fecha de la venta. */
  ingresosSinCosto: number;
  /** Nulos si nada de lo vendido tiene costo registrado. */
  costo: number | null;
  ganancia: number | null;
  /** Porcentaje con un decimal. */
  margen: number | null;
  /** El costo de alguna presentación cambió dentro del período. */
  costoCambio: boolean;
}

export interface PresentacionRentable extends Rentabilidad {
  modalidadId: string;
  nombre: string;
}

export interface ProductoRentable extends Rentabilidad {
  productoId: string;
  nombre: string;
  categoria: string;
  presentaciones: PresentacionRentable[];
}

export interface CategoriaRentable extends Rentabilidad {
  categoriaId: string;
  nombre: string;
  productos: number;
}

/** Las tortas personalizadas: su costo es la estimación del negocio (no incluye ingredientes). */
export interface TortasRentables extends Rentabilidad {
  leyenda: string;
}

export interface SenaRetenida {
  /** "Pedido N° 15". */
  pedido: string;
  cliente: string;
  /** `AAAA-MM-DD` en que se canceló. */
  fecha: string;
  monto: number;
}

export interface FiltrosReporteRentabilidad {
  desde: string;
  hasta: string;
  canal: string;
  categoria: string;
  producto: string;
}

export interface ReporteRentabilidad {
  filtros: FiltrosReporteRentabilidad;
  /** Si hubo algo vendido con los filtros elegidos. */
  hayVentas: boolean;
  /** Todo junto: productos y tortas personalizadas. */
  resumen: Rentabilidad;
  /** De mayor a menor margen; los que no tienen costo, al final. */
  productos: ProductoRentable[];
  categorias: CategoriaRentable[];
  /** Los totales de las tablas de productos y categorías (sin las tortas). */
  totalProductos: Rentabilidad;
  tortas: TortasRentables | null;
  /** Nulo cuando no corresponde mostrarlas (con filtro de categoría o de producto, u otro canal). */
  senasRetenidas: { total: number; pedidos: SenaRetenida[] } | null;
}

export interface OpcionProducto {
  id: string;
  nombre: string;
  categoriaId: string;
}
