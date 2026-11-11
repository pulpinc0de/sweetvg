import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/**
 * Lo que el negocio suma al precio base de una torta: diseño, insumos especiales y horas de
 * trabajo. Una mesa dulce sola no lleva estimación, así que todo es opcional acá; el servicio
 * exige lo que corresponde según el tipo de pedido.
 */
export class EstimarCostoDto {
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá el costo del diseño.' },
  )
  @Min(0, { message: 'El costo del diseño no puede ser negativo.' })
  @Max(9_999_999, { message: 'Revisá el monto: es demasiado alto.' })
  costoDiseno?: number;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(300, { message: 'Usá hasta 300 caracteres.' })
  descripcionInsumosEspeciales?: string;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá el monto de los insumos.' },
  )
  @Min(0, { message: 'El monto de los insumos no puede ser negativo.' })
  @Max(9_999_999, { message: 'Revisá el monto: es demasiado alto.' })
  montoInsumosEspeciales?: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá las horas de trabajo.' },
  )
  @Min(0.01, { message: 'Las horas de trabajo tienen que ser mayores a cero.' })
  @Max(999, { message: 'Revisá las horas: son demasiadas.' })
  horasManoObra?: number;
}
