import type { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL devuelve las columnas `numeric` (precios, porcentajes) como texto para no
 * perder precisión. Esto las convierte a número al leerlas; al guardar no cambia nada.
 */
export const transformadorNumerico: ValueTransformer = {
  to: (valor: number | null | undefined) => valor,
  from: (valor: string | null) => (valor === null ? null : Number(valor)),
};
