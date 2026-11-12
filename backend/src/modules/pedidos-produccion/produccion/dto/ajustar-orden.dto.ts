import { IsInt, Max, Min } from 'class-validator';

/** Días que el Administrador suma (positivo) o resta (negativo) al tiempo estimado de la orden. */
export class AjustarOrdenDto {
  @IsInt({
    message: 'Ingresá una cantidad de días entera (puede ser negativa).',
  })
  @Min(-60, { message: 'Revisá el ajuste: es demasiado grande.' })
  @Max(60, { message: 'Revisá el ajuste: es demasiado grande.' })
  ajusteManual!: number;
}
