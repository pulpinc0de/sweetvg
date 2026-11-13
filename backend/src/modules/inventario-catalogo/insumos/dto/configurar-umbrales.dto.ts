import { IsNumber, Max, Min } from 'class-validator';
import {
  CANTIDAD_MAXIMA_INSUMO,
  MENSAJE_DECIMALES_CANTIDAD,
  ReglaCantidad,
} from './registrar-insumo.dto';

/** Stock mínimo (dispara la cotización) y máximo (hasta dónde reponer) de un insumo. */
export class ConfigurarUmbralesDto {
  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0, { message: 'El stock mínimo no puede ser negativo.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  stockMinimo!: number;

  @IsNumber(ReglaCantidad, { message: MENSAJE_DECIMALES_CANTIDAD })
  @Min(0, { message: 'El stock máximo no puede ser negativo.' })
  @Max(CANTIDAD_MAXIMA_INSUMO)
  stockMaximo!: number;
}
