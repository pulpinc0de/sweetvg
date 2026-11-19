import { IsIn, IsOptional } from 'class-validator';

/** Cómo se ordena un listado de pedidos o compras: por fecha de compra o por fecha de retiro. */
export const OrdenPorFecha = {
  Compra: 'compra',
  Retiro: 'retiro',
} as const;
export type OrdenPorFecha = (typeof OrdenPorFecha)[keyof typeof OrdenPorFecha];

/** Qué va primero: lo más reciente (como una pila: lo último, arriba) o lo más antiguo. */
export const SentidoDeOrden = {
  Reciente: 'reciente',
  Antiguo: 'antiguo',
} as const;
export type SentidoDeOrden =
  (typeof SentidoDeOrden)[keyof typeof SentidoDeOrden];

/** Los parámetros `orden` y `sentido` de la consulta. Sin ellos, cada listado usa su orden habitual. */
export class OrdenPorFechaDto {
  @IsOptional()
  @IsIn(Object.values(OrdenPorFecha), {
    message: 'Elegí cómo ordenar: por fecha de compra o por fecha de retiro.',
  })
  orden?: OrdenPorFecha;

  @IsOptional()
  @IsIn(Object.values(SentidoDeOrden), {
    message: 'Elegí qué mostrar primero: lo más reciente o lo más antiguo.',
  })
  sentido?: SentidoDeOrden;
}

/**
 * Para ordenar por fecha: lo más reciente primero (por defecto) o lo más antiguo primero. Lo que
 * no tiene fecha va siempre al final.
 */
export function compararFechas(
  a: Date | null,
  b: Date | null,
  sentido: SentidoDeOrden = SentidoDeOrden.Reciente,
): number {
  if (a === null || b === null) {
    return a === b ? 0 : a === null ? 1 : -1;
  }
  const diferencia = b.getTime() - a.getTime();
  return sentido === SentidoDeOrden.Reciente ? diferencia : -diferencia;
}
