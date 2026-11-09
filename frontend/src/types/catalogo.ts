/** Lo que devuelve `GET /api/catalogo`. Los precios y la disponibilidad los calcula el servidor. */

export interface PresentacionCatalogo {
  id: string;
  nombre: string;
  precio: number;
  /** Hay stock suficiente para vender al menos una de estas presentaciones. */
  disponible: boolean;
}

export interface ProductoCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagenes: string[];
  disponible: boolean;
  presentaciones: PresentacionCatalogo[];
}

export interface CategoriaCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  productos: ProductoCatalogo[];
}

export interface RespuestaCatalogo {
  categorias: CategoriaCatalogo[];
  /** Todas las categorías con productos, para armar los filtros sin importar la búsqueda. */
  categoriasDisponibles: { id: string; nombre: string }[];
}

export interface FiltrosCatalogo {
  busqueda: string;
  /** Vacío = todas las categorías. */
  categoriaId: string;
}
