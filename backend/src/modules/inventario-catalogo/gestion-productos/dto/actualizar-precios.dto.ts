import {
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  NotEquals,
} from 'class-validator';

/** Subir o bajar los precios de todo el catálogo (sin categoría) o de una categoría. */
export class ActualizarPreciosDto {
  @IsOptional()
  @IsUUID()
  categoriaId?: string;

  /** Positivo para aumentar, negativo para bajar. */
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá un porcentaje con hasta 2 decimales.' },
  )
  @NotEquals(0, { message: 'El porcentaje no puede ser cero.' })
  @Min(-99.99, { message: 'El porcentaje tiene que ser mayor a -100.' })
  @Max(1000)
  porcentaje!: number;
}
