import type { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL devuelve las columnas `numeric` (precios, porcentajes) como texto para no
 * perder precisión. Esto las convierte a número al leerlas; al guardar no cambia nada.
 */
export const transformadorNumerico: ValueTransformer = {
  to: (valor: number | null | undefined) => valor,
  from: (valor: string | null) => (valor === null ? null : Number(valor)),
};

/**
 * Monto por cantidad sin errores de coma flotante (0.1 × 3 no da 0.30000000000000004):
 * se calcula en centavos enteros.
 */
export function multiplicarMonto(monto: number, cantidad: number): number {
  return (Math.round(monto * 100) * cantidad) / 100;
}

/** Suma de montos, también en centavos enteros. */
export function sumarMontos(montos: number[]): number {
  return (
    montos.reduce((total, monto) => total + Math.round(monto * 100), 0) / 100
  );
}

/** Un monto para mostrar a una persona (por ejemplo, "$ 25.000,00"). */
export function formatearMonto(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(monto);
}
