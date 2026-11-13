import {
  IsDateString,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  CANTIDAD_MAXIMA_INSUMO,
  MENSAJE_DECIMALES_CANTIDAD,
  ReglaCantidad,
} from './registrar-insumo.dto';

/** Tope del precio unitario de compra, para evitar errores de tipeo absurdos. */
export const PRECIO_MAXIMO_INSUMO = 99_999_999;

/** Ingreso de un lote de un insumo al depósito. */
export class RegistrarEntradaLoteDto {
  /** En la unidad del insumo. */
  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0.001, { message: 'La cantidad tiene que ser mayor a cero.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  cantidad!: number;

  /** Precio por unidad del insumo (por kilo, por litro, por unidad...). */
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Ingresá un precio con hasta 2 decimales.' },
  )
  @Min(0.01, { message: 'El precio tiene que ser mayor a cero.' })
  @Max(PRECIO_MAXIMO_INSUMO)
  precioUnitario!: number;

  /** Sin proveedor, el lote queda sin proveedor de origen. */
  @IsOptional()
  @IsUUID()
  proveedorId?: string;

  /** `AAAA-MM-DD`. Obligatoria si el insumo es perecedero. */
  @IsOptional()
  @IsDateString({ strict: true })
  fechaVencimiento?: string;
}
