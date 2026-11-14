import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { TipoMovimientoInsumo } from '../entities/movimiento-insumo.entity';
import {
  CANTIDAD_MAXIMA_INSUMO,
  MENSAJE_DECIMALES_CANTIDAD,
  ReglaCantidad,
} from './registrar-insumo.dto';

/** Las salidas que se registran a mano. Los ingresos se registran con la entrada de lote. */
export const TIPOS_DE_SALIDA = [
  TipoMovimientoInsumo.EgresoConsumo,
  TipoMovimientoInsumo.AjusteDesperdicio,
  TipoMovimientoInsumo.BajaVencimiento,
] as const;
export type TipoDeSalida = (typeof TIPOS_DE_SALIDA)[number];

/** Una salida de stock de un insumo: consumo, desperdicio o baja de un lote vencido. */
export class RegistrarMovimientoDto {
  @IsIn(TIPOS_DE_SALIDA)
  tipoMovimiento!: TipoDeSalida;

  /** Obligatoria en consumo y desperdicio. En la baja por vencimiento se usa el saldo del lote. */
  @IsOptional()
  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0.001, { message: 'La cantidad tiene que ser mayor a cero.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  cantidad?: number;

  /** Obligatorio en el ajuste por desperdicio y en la baja por vencimiento. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(200)
  motivo?: string;

  /** El lote vencido a dar de baja (solo en la baja por vencimiento). */
  @IsOptional()
  @IsUUID()
  loteId?: string;
}
