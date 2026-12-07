/** Una forma de comprar un producto (por ejemplo, "Entera" o "Porción"). */
export interface PresentacionCatalogo {
  id: string;
  nombre: string;
  /** Precio vigente al público. `null` para quien no ingresó con su cuenta. */
  precio: number | null;
  /** Hay stock suficiente para vender al menos una de estas presentaciones. `null` sin sesión. */
  disponible: boolean | null;
}

export interface ProductoCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  /** Nombre de la categoría en la que se clasifica el producto. */
  categoria: string;
  imagenes: string[];
  /** Falso cuando ninguna presentación se puede vender: el producto se muestra "Sin stock". `null` sin sesión. */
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
  /** Los precios y la disponibilidad solo se informan a quien ingresó con su cuenta. */
  conPrecios: boolean;
  /** Categorías con los productos que cumplen la búsqueda y el filtro pedidos. */
  categorias: CategoriaCatalogo[];
  /** Todas las categorías que tienen productos, para armar los filtros sin importar la búsqueda. */
  categoriasDisponibles: { id: string; nombre: string }[];
}

export interface RespuestaMasVendidos {
  /** Los precios y la disponibilidad solo se informan a quien ingresó con su cuenta. */
  conPrecios: boolean;
  /** Las tortas y tartas que más compra la gente, de la primera a la última; las que no se vendieron van al final. */
  productos: ProductoCatalogo[];
}

export interface RespuestaFavoritos {
  /** Siempre `true`: solo lo ve un cliente con sesión. */
  conPrecios: boolean;
  /** Lo que más compró el cliente y, para completar, productos de la categoría que más compra. Vacío si todavía no compró. */
  productos: ProductoCatalogo[];
}
