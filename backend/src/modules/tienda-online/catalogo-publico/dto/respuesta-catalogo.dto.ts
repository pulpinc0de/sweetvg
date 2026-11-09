/** Una forma de comprar un producto (por ejemplo, "Entera" o "Porción"). */
export interface PresentacionCatalogo {
  id: string;
  nombre: string;
  /** Precio vigente al público. */
  precio: number;
  /** Hay stock suficiente para vender al menos una de estas presentaciones. */
  disponible: boolean;
}

export interface ProductoCatalogo {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagenes: string[];
  /** Falso cuando ninguna presentación se puede vender: el producto se muestra "Sin stock". */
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
  /** Categorías con los productos que cumplen la búsqueda y el filtro pedidos. */
  categorias: CategoriaCatalogo[];
  /** Todas las categorías que tienen productos, para armar los filtros sin importar la búsqueda. */
  categoriasDisponibles: { id: string; nombre: string }[];
}
