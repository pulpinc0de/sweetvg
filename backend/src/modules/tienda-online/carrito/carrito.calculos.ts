/**
 * Cálculos de stock del carrito. Son funciones puras: no tocan la base de datos.
 *
 * El stock se cuenta en la unidad base del producto, y todas las presentaciones de un mismo
 * producto comparten el mismo stock: 1 torta entera (8 porciones) más 3 porciones usan 11.
 */

/** Cuántas unidades de una presentación se pueden llevar, dado lo que usan las otras del carrito. */
export function maximoDePresentacion(
  disponibles: number,
  usadasPorOtras: number,
  unidadesBase: number,
): number {
  return Math.max(0, Math.floor((disponibles - usadasPorOtras) / unidadesBase));
}

/** Aviso para un ítem que ya está en el carrito y supera lo que hay. `null` si alcanza. */
export function avisoDeStock(maximo: number, cantidad: number): string | null {
  if (cantidad <= maximo) return null;
  return maximo === 0
    ? 'Sin stock disponible.'
    : `No hay stock suficiente. Podés llevar hasta ${maximo}.`;
}

/** Mensaje al agregar de más: cuántas unidades todavía se pueden sumar. */
export function mensajeAlAgregar(
  maximo: number,
  cantidadActual: number,
): string {
  const quedan = Math.max(0, maximo - cantidadActual);
  if (quedan > 0) {
    return `Sin stock disponible. Todavía podés agregar ${quedan} más.`;
  }
  return cantidadActual > 0
    ? 'Sin stock disponible. Ya tenés en el carrito todas las unidades que hay.'
    : 'Sin stock disponible.';
}

/** Mensaje al cambiar la cantidad de un ítem por una que supera lo que hay. */
export function mensajeAlModificar(maximo: number): string {
  return maximo === 0
    ? 'Sin stock disponible.'
    : `Sin stock suficiente. La cantidad máxima es ${maximo}.`;
}
