import { IsIn, IsOptional } from 'class-validator';

/** Cómo se ordena un listado de pedidos o compras: por fecha de compra o por fecha de retiro. */
export const OrdenPorFecha = {
  Compra: 'compra',
  Retiro: 'retiro',
} as const;
export type OrdenPorFecha = (typeof OrdenPorFecha)[keyof typeof OrdenPorFecha];

/** El parámetro `orden` de la consulta. Sin él, cada listado usa su orden habitual. */
export class OrdenPorFechaDto {
  @IsOptional()
  @IsIn(Object.values(OrdenPorFecha), {
    message: 'Elegí cómo ordenar: por fecha de compra o por fecha de retiro.',
  })
  orden?: OrdenPorFecha;
}

/** Para ordenar de lo más reciente a lo más antiguo; lo que no tiene fecha va al final. */
export function masRecientePrimero(a: Date | null, b: Date | null): number {
  return (b?.getTime() ?? -Infinity) - (a?.getTime() ?? -Infinity);
}
