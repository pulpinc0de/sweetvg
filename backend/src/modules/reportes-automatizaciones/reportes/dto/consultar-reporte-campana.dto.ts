import { IsDateString, IsOptional, IsUUID, Matches } from 'class-validator';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

/** Filtros del Reporte de Efectividad de la Campaña. Sin fechas, el mes en curso. */
export class ConsultarReporteCampanaDto {
  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  desde?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  hasta?: string;

  @IsOptional()
  @IsUUID('all', { message: 'Elegí una ejecución de la lista.' })
  ejecucionId?: string;
}
