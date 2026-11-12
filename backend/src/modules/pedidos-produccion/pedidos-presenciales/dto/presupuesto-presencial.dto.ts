import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { EstimarSolicitudDto } from '../../../tienda-online/solicitudes/dto/estimar-solicitud.dto';

/**
 * Lo que hace falta para calcular el precio de un pedido que se toma en el local: lo mismo que
 * una solicitud online (tipo, torta y mesa dulce) más la estimación del negocio si hay torta.
 * La estimación es opcional acá; el servicio exige lo que corresponde según el tipo de pedido.
 */
export class PresupuestoPresencialDto extends EstimarSolicitudDto {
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
