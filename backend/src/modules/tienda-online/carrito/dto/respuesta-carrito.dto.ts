/** Un producto del carrito. El precio, el subtotal y el aviso los calcula el servidor. */
export interface ItemCarritoVista {
  id: string;
  productoId: string;
  nombre: string;
  imagen: string | null;
  /** Presentación elegida (por ejemplo, "Entera"). */
  presentacion: string;
  cantidad: number;
  /** Precio de una unidad al momento de agregarla al carrito. */
  precioUnitario: number;
  /** `precioUnitario` por `cantidad`. */
  subtotal: number;
  /**
   * Si el producto ya no se puede comprar tal como está en el carrito (se desactivó o no hay
   * stock suficiente), el motivo en lenguaje natural. `null` si no hay ningún problema.
   */
  aviso: string | null;
}

export interface CarritoVista {
  items: ItemCarritoVista[];
  /** Total de unidades en el carrito (el contador del encabezado). */
  cantidadTotal: number;
  total: number;
}
