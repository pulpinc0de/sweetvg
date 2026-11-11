import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { EstimarSolicitudDto } from './estimar-solicitud.dto';

export class CrearSolicitudDto extends EstimarSolicitudDto {
  /** Día de retiro, `AAAA-MM-DD`. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Elegí el día en que vas a retirar.',
  })
  fecha!: string;

  /** Hora de retiro, `HH:mm`. */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Elegí la hora en que vas a retirar.',
  })
  hora!: string;

  /** Temática y decoración (texto libre). */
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

  /** Rutas de las imágenes ya subidas (ver `POST /solicitudes/imagenes`). */
  @IsOptional()
  @IsArray({ message: 'Revisá las imágenes adjuntas.' })
  @ArrayMaxSize(5, { message: 'Podés adjuntar hasta 5 imágenes.' })
  @IsString({ each: true, message: 'Revisá las imágenes adjuntas.' })
  imagenes?: string[];

  /** El cliente leyó y aceptó los términos (se pide en la mesa dulce sin torta). */
  @IsOptional()
  @IsBoolean({ message: 'Revisá este dato.' })
  aceptaTerminos?: boolean;
}
