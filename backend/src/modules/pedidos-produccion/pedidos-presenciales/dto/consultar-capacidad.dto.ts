import { Matches } from 'class-validator';

export class ConsultarCapacidadDto {
  /** Día de retiro, `AAAA-MM-DD`: se informa la carga de su semana. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Elegí el día de retiro.' })
  fecha!: string;
}
