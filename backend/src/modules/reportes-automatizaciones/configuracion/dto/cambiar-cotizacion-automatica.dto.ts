import { IsBoolean, IsOptional } from 'class-validator';

export class CambiarCotizacionAutomaticaDto {
  @IsOptional()
  @IsBoolean({ message: 'Indicá si la cotización automática queda activa.' })
  activa?: boolean;

  /** Si al cerrar una cotización se le encarga solo a los proveedores que ganaron. */
  @IsOptional()
  @IsBoolean({ message: 'Indicá si el encargo automático queda activo.' })
  encargoAutomatico?: boolean;
}

export interface EstadoCotizacionAutomatica {
  activa: boolean;
  encargoAutomatico: boolean;
}
