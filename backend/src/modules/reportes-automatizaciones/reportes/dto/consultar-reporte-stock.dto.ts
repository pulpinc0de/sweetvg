import {
  IsDateString,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';
import { EstadoSolicitudCotizacion } from '../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
import { EstadoStockReporte } from './respuesta-reporte-stock.dto';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

/** Filtros del panel de stock actual. */
export class ConsultarReporteStockDto {
  @IsOptional()
  @IsIn(Object.values(EstadoStockReporte), {
    message: 'Elegí un estado de la lista.',
  })
  estado?: EstadoStockReporte;

  @IsOptional()
  @IsUUID('all', { message: 'Elegí un proveedor de la lista.' })
  proveedorId?: string;
}

/** Filtros del historial de solicitudes de cotización. */
export class ConsultarHistorialCotizacionesDto {
  @IsOptional()
  @IsUUID('all', { message: 'Elegí un proveedor de la lista.' })
  proveedorId?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  desde?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  hasta?: string;

  @IsOptional()
  @IsIn(Object.values(EstadoSolicitudCotizacion), {
    message: 'Elegí un estado de la lista.',
  })
  estado?: EstadoSolicitudCotizacion;
}
