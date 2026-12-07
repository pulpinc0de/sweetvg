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
  /** Los productos que más compra la gente, del primero al último. Vacío si todavía no hay ventas. */
  productos: ProductoCatalogo[];
}
