import {
  IsDateString,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
import { CanalReporte } from './respuesta-reporte-ventas.dto';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

/** Filtros del Reporte de Ventas por Período. Sin fechas, el mes en curso. */
export class ConsultarReporteVentasDto {
  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  desde?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  hasta?: string;

  @IsOptional()
  @IsIn(Object.values(CanalReporte), { message: 'Elegí un canal de la lista.' })
  canal?: CanalReporte;

  @IsOptional()
  @IsUUID('all', { message: 'Elegí una categoría de la lista.' })
  categoriaId?: string;

  @IsOptional()
  @IsUUID('all', { message: 'Elegí un cliente de la lista.' })
  clienteId?: string;
}
