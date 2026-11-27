import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Una línea de la venta: qué presentación y cuántas. */
export class ItemVentaDto {
  @IsUUID('all', { message: 'Elegí el producto.' })
  modalidadId!: string;

  @IsInt({ message: 'La cantidad tiene que ser un número entero.' })
  @Min(1, { message: 'La cantidad tiene que ser al menos 1.' })
  @Max(999, { message: 'Revisá la cantidad: es demasiado alta.' })
  cantidad!: number;
}

/** Lo que se vende, a quién y con qué descuento. Es la base para calcular y para confirmar. */
export class DatosVentaDto {
  @IsArray({ message: 'Agregá al menos un producto.' })
  @ArrayMinSize(1, { message: 'Agregá al menos un producto.' })
  @ArrayMaxSize(50, {
    message: 'Una venta puede tener hasta 50 productos distintos.',
  })
  @ValidateNested({ each: true })
  @Type(() => ItemVentaDto)
  items!: ItemVentaDto[];

  /** Sin cliente, la venta es a "Consumidor final". */
  @IsOptional()
  @IsUUID('all', { message: 'Elegí un cliente de la lista.' })
  clienteId?: string;

  /** Porcentaje sobre el total de la venta. Opcional. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El descuento tiene que ser un número, con hasta 2 decimales.' },
  )
  @Min(0.01, { message: 'El descuento tiene que ser mayor que 0%.' })
  @Max(99.99, { message: 'El descuento tiene que ser menor que 100%.' })
  porcentajeDescuento?: number;

  /** Obligatorio si hay descuento (por ejemplo, "cliente frecuente"). */
  @ValidateIf((datos: DatosVentaDto) => datos.porcentajeDescuento != null)
  @Recortar()
  @IsString({ message: 'Indicá el motivo del descuento.' })
  @IsNotEmpty({ message: 'Indicá el motivo del descuento.' })
  @MaxLength(200, { message: 'Usá hasta 200 caracteres.' })
  motivoDescuento?: string;

  /** El código del cupón de la campaña de reactivación que trae el cliente. Opcional. */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Escribí el código del cupón.' })
  @MaxLength(20, { message: 'Revisá el código del cupón: es demasiado largo.' })
  codigoCupon?: string;
}
