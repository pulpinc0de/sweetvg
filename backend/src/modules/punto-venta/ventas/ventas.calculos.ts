import { multiplicarMonto, sumarMontos } from '../../../common/utils/dinero';

/** Suma de cantidad × precio unitario de cada línea, sin errores de coma flotante. */
export function calcularSubtotal(
  lineas: { cantidad: number; precioUnitario: number }[],
): number {
  return sumarMontos(
    lineas.map((l) => multiplicarMonto(l.precioUnitario, l.cantidad)),
  );
}

/**
 * Cuánto se descuenta de un subtotal con el porcentaje dado, redondeado al centavo. Sin
 * porcentaje no hay descuento.
 */
export function calcularDescuento(
  subtotal: number,
  porcentaje: number | null | undefined,
): number {
  if (!porcentaje) return 0;
  return Math.round((Math.round(subtotal * 100) * porcentaje) / 100) / 100;
}

/** Lo que se descontó en una venta ya registrada: su subtotal menos lo que se cobró. */
export function descuentoDeLaVenta(venta: {
  montoTotal: number;
  detalles: { cantidad: number; precioUnitario: number }[];
}): number {
  return sumarMontos([calcularSubtotal(venta.detalles), -venta.montoTotal]);
}
