import { IsNumber, Max, Min } from 'class-validator';

export class CambiarPrecioCubiertaDto {
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá un precio con hasta 2 decimales.' },
  )
  @Min(0.01, { message: 'El precio tiene que ser mayor a cero.' })
  @Max(99_999_999)
  precioPorKilo!: number;
}
