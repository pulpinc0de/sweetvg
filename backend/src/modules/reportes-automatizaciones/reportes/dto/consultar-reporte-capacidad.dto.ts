import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
import { NombreEstadoPedido } from '../../../pedidos-produccion/pedidos/entities/estado-pedido.entity';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

/** Los estados que se pueden elegir en el filtro: los de un pedido que sigue en curso. */
export const ESTADOS_ACTIVOS_DEL_REPORTE = [
  NombreEstadoPedido.PendienteDeSena,
  NombreEstadoPedido.Senado,
  NombreEstadoPedido.EnProduccion,
  NombreEstadoPedido.ListoParaEntrega,
] as const;
export type EstadoActivoDelReporte =
  (typeof ESTADOS_ACTIVOS_DEL_REPORTE)[number];

/** Filtros del Reporte de Estado de Pedidos y Capacidad. Sin semana, la semana en curso. */
export class ConsultarReporteCapacidadDto {
  /** Cualquier día de la semana que se quiere ver (`AAAA-MM-DD`): se toma de lunes a domingo. */
  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  semana?: string;

  @IsOptional()
  @IsIn(ESTADOS_ACTIVOS_DEL_REPORTE, {
    message: 'Elegí un estado de la lista.',
  })
  estado?: EstadoActivoDelReporte;

  @IsOptional()
  @IsUUID('all', { message: 'Elegí un cliente de la lista.' })
  clienteId?: string;

  /** Suma los pedidos entregados y cancelados de la semana. */
  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === 'true' || value === true,
  )
  @IsBoolean()
  incluirTerminados?: boolean;
}
