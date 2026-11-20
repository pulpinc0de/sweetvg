import {
  IsArray,
  ArrayUnique,
  ArrayMaxSize,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Tope de una cantidad de insumo (en su unidad), para evitar errores de tipeo absurdos. */
export const CANTIDAD_MAXIMA_INSUMO = 999_999_999;

/** Una cantidad de insumo: hasta tres decimales (por ejemplo, 0,250 kg). */
export const ReglaCantidad = { maxDecimalPlaces: 3 } as const;
export const MENSAJE_DECIMALES_CANTIDAD =
  'Ingresá un número con hasta 3 decimales.';

/** Alta de un insumo. Los umbrales son opcionales, pero van los dos juntos. */
export class RegistrarInsumoDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre!: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsUUID()
  unidadMedidaId!: string;

  @IsBoolean()
  esPerecedero!: boolean;

  /** Los proveedores que lo venden: a todos se les pide cotización cuando baja del mínimo. */
  @IsOptional()
  @IsArray({ message: 'Elegí los proveedores de la lista.' })
  @ArrayMaxSize(20, { message: 'Podés elegir hasta 20 proveedores.' })
  @ArrayUnique({ message: 'Cada proveedor puede elegirse una sola vez.' })
  @IsUUID('4', { each: true, message: 'Elegí los proveedores de la lista.' })
  proveedorIds?: string[];

  @IsOptional()
  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0, { message: 'El stock mínimo no puede ser negativo.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  stockMinimo?: number;

  @IsOptional()
  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0, { message: 'El stock máximo no puede ser negativo.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  stockMaximo?: number;
}
