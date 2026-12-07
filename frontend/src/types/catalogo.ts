/** Lo que devuelve `GET /api/catalogo`. Los precios y la disponibilidad los calcula el servidor. */

export interface PresentacionCatalogo {
  id: string;
  nombre: string;
  /** `null` para quien no ingresó con su cuenta: el servidor no informa precios. */
  precio: number | null;
  /** Hay stock suficiente para vender al menos una de estas presentaciones. `null` sin sesión. */
  disponible: boolean | null;
}

export interface ProductoCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  /** Nombre de la categoría del producto. */
  categoria?: string;
  imagenes: string[];
  disponible: boolean | null;
  presentaciones: PresentacionCatalogo[];
}

export interface CategoriaCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  productos: ProductoCatalogo[];
}

export interface RespuestaCatalogo {
  /** Los precios y la disponibilidad solo llegan a quien ingresó con su cuenta. */
  conPrecios: boolean;
  categorias: CategoriaCatalogo[];
  /** Todas las categorías con productos, para armar los filtros sin importar la búsqueda. */
  categoriasDisponibles: { id: string; nombre: string }[];
}

export interface FiltrosCatalogo {
  busqueda: string;
  /** Vacío = todas las categorías. */
  categoriaId: string;
}

/** Lo que devuelve `GET /api/catalogo/mas-vendidos`: las tortas que más compra la gente, calculadas por el servidor. */
export interface RespuestaMasVendidos {
  conPrecios: boolean;
  /** De la más comprada a la menos comprada; las que todavía no se vendieron van al final. */
  productos: ProductoCatalogo[];
}

/** Lo que devuelve `GET /api/catalogo/favoritos`: lo que más compró el cliente y lo que le gusta. */
export interface RespuestaFavoritos {
  conPrecios: boolean;
  /** Vacío si el cliente todavía no compró. */
  productos: ProductoCatalogo[];
}
