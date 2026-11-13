import { IsBoolean } from 'class-validator';

export class CambiarCotizacionAutomaticaDto {
  @IsBoolean({ message: 'Indicá si la cotización automática queda activa.' })
  activa!: boolean;
}

export interface EstadoCotizacionAutomatica {
  activa: boolean;
}
