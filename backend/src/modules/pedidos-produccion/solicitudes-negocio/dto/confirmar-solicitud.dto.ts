import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

/** Confirmar una solicitud: el precio lo calcula el sistema; el negocio puede dejarle un mensaje al cliente. */
export class ConfirmarSolicitudDto {
  /** Mensaje del negocio para el cliente (opcional). */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(500, { message: 'Usá hasta 500 caracteres.' })
  notaParaCliente?: string;
}
