import { IsNumber, Max, Min } from 'class-validator';

export class ActualizarParametrosDto {
  /** Lo que vale la hora de trabajo, con el que se estima la mano de obra de las tortas. */
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá cuánto vale la hora de trabajo.' },
  )
  @Min(0, { message: 'El valor de la hora no puede ser negativo.' })
  @Max(9_999_999, { message: 'Revisá el valor: es demasiado alto.' })
  costoManoObraHora!: number;
}
