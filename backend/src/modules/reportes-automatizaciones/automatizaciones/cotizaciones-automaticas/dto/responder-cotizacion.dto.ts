import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/** Lo que el proveedor contesta por cada insumo: precio y cantidad, o que no lo tiene. */
export class RespuestaDeInsumoDto {
  @IsUUID('4', { message: 'Revisá este dato.' })
  detalleId!: string;

  /** Si no lo vende o no tiene: no hace falta precio ni cantidad. */
  @IsOptional()
  @IsBoolean({ message: 'Revisá este dato.' })
  noLoTengo?: boolean;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Escribí el precio con hasta dos decimales.' },
  )
  @Min(0.01, { message: 'El precio tiene que ser mayor que cero.' })
  @Max(99_999_999, { message: 'Revisá el precio: es demasiado alto.' })
  precioUnitario?: number;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 3 },
    { message: 'Escribí la cantidad con hasta tres decimales.' },
  )
  @Min(0.001, { message: 'La cantidad tiene que ser mayor que cero.' })
  @Max(9_999_999, { message: 'Revisá la cantidad: es demasiado alta.' })
  cantidadOfrecida?: number;
}

/** La respuesta del proveedor a su solicitud de cotización, desde el enlace. */
export class ResponderCotizacionDto {
  @IsArray({ message: 'Completá los insumos.' })
  @ArrayMinSize(1, { message: 'Completá los insumos.' })
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => RespuestaDeInsumoDto)
  items!: RespuestaDeInsumoDto[];
}
