import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { EstadoVistoDto } from './estado-visto.dto';

/** Cancelar Pedido Presencial: la cancelación que hace el personal, de cualquier canal. */
export class CancelarPedidoNegocioDto extends EstadoVistoDto {
  @Recortar()
  @IsString({ message: 'Escribí el motivo de la cancelación.' })
  @IsNotEmpty({ message: 'Escribí el motivo de la cancelación.' })
  @MaxLength(200, { message: 'Usá hasta 200 caracteres.' })
  motivo!: string;
}
