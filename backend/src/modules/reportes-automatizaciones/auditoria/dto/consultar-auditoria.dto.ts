import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { NombreTipoAccion } from '../entities/tipo-accion-auditoria.entity';

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MENSAJE_FECHA = 'Elegí una fecha válida.';

/** Valor del filtro de usuario para las acciones automáticas. */
export const USUARIO_SISTEMA = 'sistema';

/** Filtros de Consultar Auditoría. Sin fechas, los últimos 30 días. */
export class ConsultarAuditoriaDto {
  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  desde?: string;

  @IsOptional()
  @Matches(SOLO_FECHA, { message: MENSAJE_FECHA })
  @IsDateString({ strict: true }, { message: MENSAJE_FECHA })
  hasta?: string;

  /** El id de un usuario, o "sistema" para las acciones automáticas. */
  @IsOptional()
  @Matches(
    new RegExp(
      `^(${USUARIO_SISTEMA}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$`,
      'i',
    ),
    { message: 'Elegí un usuario de la lista.' },
  )
  usuarioId?: string;

  @IsOptional()
  @IsIn(Object.values(NombreTipoAccion), {
    message: 'Elegí un tipo de acción de la lista.',
  })
  tipo?: NombreTipoAccion;

  @IsOptional()
  @IsString({ message: 'Elegí una entidad de la lista.' })
  @MaxLength(60, { message: 'Elegí una entidad de la lista.' })
  entidad?: string;

  /** El identificador del registro afectado (o su comienzo). */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Escribí el número de registro.' })
  @MaxLength(60, { message: 'El número de registro es demasiado largo.' })
  registro?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La página no es válida.' })
  @Min(1, { message: 'La página no es válida.' })
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La cantidad por página no es válida.' })
  @Min(1, { message: 'La cantidad por página no es válida.' })
  @Max(100, { message: 'Se pueden ver hasta 100 acciones por página.' })
  limite?: number;
}
