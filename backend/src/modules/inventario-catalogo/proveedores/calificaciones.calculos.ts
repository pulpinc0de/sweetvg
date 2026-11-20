/** La calificación de los encargos a un proveedor: despacho, precio y calidad (decisión del 20/11/2026). */

/** Bajo, Medio y Alto valen 1, 2 y 3. */
export const VALOR_CALIFICACION = { Bajo: 1, Medio: 2, Alto: 3 } as const;

export interface CalificacionDeEncargo {
  despacho: keyof typeof VALOR_CALIFICACION;
  precio: keyof typeof VALOR_CALIFICACION;
  calidad: keyof typeof VALOR_CALIFICACION;
}

/** El promedio de cada criterio y el general, de 1 a 3 y con dos decimales. */
export interface PromedioDeCalificaciones {
  despacho: number;
  precio: number;
  calidad: number;
  general: number;
  /** De cuántos encargos sale el promedio. */
  cantidad: number;
}

const redondear = (valor: number) => Math.round(valor * 100) / 100;

/** El promedio de las calificaciones de los encargos de un proveedor; null si no tiene ninguna. */
export function promediarCalificaciones(
  calificaciones: CalificacionDeEncargo[],
): PromedioDeCalificaciones | null {
  if (calificaciones.length === 0) return null;
  const promedio = (criterio: keyof CalificacionDeEncargo) =>
    calificaciones.reduce(
      (total, c) => total + VALOR_CALIFICACION[c[criterio]],
      0,
    ) / calificaciones.length;
  const despacho = promedio('despacho');
  const precio = promedio('precio');
  const calidad = promedio('calidad');
  return {
    despacho: redondear(despacho),
    precio: redondear(precio),
    calidad: redondear(calidad),
    general: redondear((despacho + precio + calidad) / 3),
    cantidad: calificaciones.length,
  };
}
