import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { EstimarCostoDto } from './estimar-costo.dto';

export class ConfirmarSolicitudDto extends EstimarCostoDto {
  /** Mensaje del negocio para el cliente (opcional). */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(500, { message: 'Usá hasta 500 caracteres.' })
  notaParaCliente?: string;
}
