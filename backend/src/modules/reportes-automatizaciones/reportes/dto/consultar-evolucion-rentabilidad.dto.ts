import { Type } from 'class-transformer';
import { IsIn, IsOptional, Matches } from 'class-validator';

/** Los períodos que se pueden elegir para ver la ganancia mes a mes. */
export const MESES_DE_EVOLUCION = [3, 6, 12, 24] as const;

/** El valor de `parte` para ver solo las tortas personalizadas. */
export const SOLO_TORTAS = 'tortas';

export class ConsultarEvolucionRentabilidadDto {
  /** Cuántos meses mostrar, contando el actual. Sin dato, 6. */
  @IsOptional()
  @Type(() => Number)
  @IsIn(MESES_DE_EVOLUCION, { message: 'Elegí un período de la lista.' })
  meses?: number;

  /** Una categoría del catálogo o las tortas personalizadas. Sin dato, todo. */
  @IsOptional()
  @Matches(/^(tortas|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i, {
    message: 'Elegí qué ver de la lista.',
  })
  parte?: string;
}
