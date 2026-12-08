import { IsOptional, Matches } from 'class-validator';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Un rango de fechas de retiro (`AAAA-MM-DD`, en hora de Argentina), con ambos extremos incluidos. */
export class FiltrosDeFechaDto {
  @IsOptional()
  @Matches(FECHA, { message: 'Elegí una fecha válida.' })
  desde?: string;

  @IsOptional()
  @Matches(FECHA, { message: 'Elegí una fecha válida.' })
  hasta?: string;
}
