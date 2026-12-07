import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

/** Los períodos que se pueden elegir para ver la ganancia mes a mes. */
export const MESES_DE_EVOLUCION = [3, 6, 12, 24] as const;

export class ConsultarEvolucionRentabilidadDto {
  /** Cuántos meses mostrar, contando el actual. Sin dato, 6. */
  @IsOptional()
  @Type(() => Number)
  @IsIn(MESES_DE_EVOLUCION, { message: 'Elegí un período de la lista.' })
  meses?: number;
}
