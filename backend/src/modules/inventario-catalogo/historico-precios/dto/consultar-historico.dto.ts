import {
  IsDateString,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

/** El período del histórico. Sin fechas, los últimos 12 meses. */
export class ConsultarHistoricoDto {
  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  desde?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  hasta?: string;
}

/** Buscar el insumo o el producto cuyo histórico se quiere ver. */
export class BuscarElementoDto {
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Escribí el nombre que buscás.' })
  @MaxLength(100, { message: 'El texto es demasiado largo.' })
  texto?: string;
}
