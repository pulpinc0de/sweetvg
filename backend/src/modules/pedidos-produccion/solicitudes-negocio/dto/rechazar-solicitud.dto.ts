import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Los motivos con los que el negocio puede rechazar una solicitud, y cómo se le informan al cliente. */
export const MOTIVOS_DE_RECHAZO = {
  FechaNoDisponible: 'Fecha no disponible',
  DisenoNoRealizable: 'Diseño o ingredientes no realizables',
  DatosInsuficientes: 'Datos insuficientes o inconsistentes',
  Otro: 'Otro',
} as const;
export type MotivoDeRechazo = keyof typeof MOTIVOS_DE_RECHAZO;

export class RechazarSolicitudDto {
  @IsIn(Object.keys(MOTIVOS_DE_RECHAZO), {
    message: 'Elegí el motivo del rechazo.',
  })
  motivo!: MotivoDeRechazo;

  /** Mensaje para el cliente. El servicio lo exige cuando el motivo es "Otro". */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(500, { message: 'Usá hasta 500 caracteres.' })
  mensaje?: string;
}
