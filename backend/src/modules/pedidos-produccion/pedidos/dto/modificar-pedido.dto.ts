import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { EstadoVistoDto } from './estado-visto.dto';

/**
 * Modificar Pedido: los datos como quedan después de editarlos. Lo que no se envía no cambia; un
 * texto vacío lo borra. Lo que se puede cambiar según el estado lo decide el servidor.
 */
export class ModificarPedidoDto extends EstadoVistoDto {
  /** Nuevo día de retiro, `AAAA-MM-DD` (va junto con la hora). */
  @ValidateIf(
    (datos: ModificarPedidoDto) =>
      datos.fecha !== undefined || datos.hora !== undefined,
  )
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Elegí el día de retiro.' })
  fecha?: string;

  @ValidateIf(
    (datos: ModificarPedidoDto) =>
      datos.fecha !== undefined || datos.hora !== undefined,
  )
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Elegí la hora de retiro.' })
  hora?: string;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(1000, { message: 'Usá hasta 1000 caracteres.' })
  tematica?: string;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(150, { message: 'Usá hasta 150 caracteres.' })
  dedicatoria?: string;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(1000, { message: 'Usá hasta 1000 caracteres.' })
  notasProduccion?: string;
}
