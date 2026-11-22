/**
 * La calificación de los encargos a un proveedor: despacho, precio y calidad, cada uno de 1 a 5
 * estrellas (decisiones del 20/11 y del 22/11/2026).
 */
export const ESTRELLAS_MINIMAS = 1;
export const ESTRELLAS_MAXIMAS = 5;

export interface CalificacionDeEncargo {
  despacho: number;
  precio: number;
  calidad: number;
}

/** El promedio de cada criterio y el general, de 1 a 5 estrellas y con dos decimales. */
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
    calificaciones.reduce((total, c) => total + c[criterio], 0) /
    calificaciones.length;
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
