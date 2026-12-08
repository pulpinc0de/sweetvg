/** Lo que devuelve la API del carrito. Precios, subtotales, total y avisos los calcula el servidor. */

export interface ItemCarrito {
  id: string;
  productoId: string;
  nombre: string;
  imagen: string | null;
  /** Presentación elegida (por ejemplo, "Entera"). */
  presentacion: string;
  cantidad: number;
  /** Precio de una unidad al momento de agregarla al carrito. */
  precioUnitario: number;
  subtotal: number;
  /** Motivo por el que el ítem ya no se puede comprar tal cual (sin stock, desactivado). */
  aviso: string | null;
}

export interface Carrito {
  items: ItemCarrito[];
  /** Total de unidades, para el contador del encabezado. */
  cantidadTotal: number;
  total: number;
}
