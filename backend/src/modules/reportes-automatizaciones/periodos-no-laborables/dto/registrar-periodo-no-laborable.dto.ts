import {
  IsDateString,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

export class RegistrarPeriodoNoLaborableDto {
  /** `AAAA-MM-DD`, incluida. */
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  fechaDesde!: string;

  /** `AAAA-MM-DD`, incluida. */
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  fechaHasta!: string;

  /** Por ejemplo, "Vacaciones de invierno". */
  @Recortar()
  @IsString()
  @IsNotEmpty({ message: 'Contá el motivo, por ejemplo "Vacaciones".' })
  @MaxLength(255, { message: 'El motivo puede tener hasta 255 caracteres.' })
  motivo!: string;
}
