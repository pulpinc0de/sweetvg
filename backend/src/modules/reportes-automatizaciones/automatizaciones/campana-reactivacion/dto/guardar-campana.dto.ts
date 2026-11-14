import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoMensajeCampana } from '../entities/cliente-campana.entity';

const LARGO_PLANTILLA = 5000;

/** Configurar Campaña de Reactivación de Clientes: se guardan todos los parámetros juntos. */
export class GuardarCampanaDto {
  @IsInt({ message: 'Escribí una cantidad entera de días.' })
  @Min(7, {
    message:
      'El umbral mínimo de inactividad es 7 días para evitar envíos masivos no deseados.',
  })
  @Max(3650, { message: 'El umbral puede ser de hasta 3650 días.' })
  umbralInactividadDias!: number;

  @IsInt({ message: 'Escribí una cantidad entera de días.' })
  @Min(1, { message: 'El plazo de seguimiento es de al menos 1 día.' })
  @Max(365, { message: 'El plazo de seguimiento puede ser de hasta 365 días.' })
  diasSeguimiento!: number;

  @IsInt({ message: 'Elegí un día de la semana.' })
  @Min(1, { message: 'Elegí un día de la semana.' })
  @Max(7, { message: 'Elegí un día de la semana.' })
  diaEjecucion!: number;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Elegí una hora válida.' })
  horaEjecucion!: string;

  @IsString({ message: 'Escribí el mensaje.' })
  @MaxLength(LARGO_PLANTILLA, {
    message: `El mensaje puede tener hasta ${LARGO_PLANTILLA} caracteres.`,
  })
  plantillaCorreo!: string;

  @IsString({ message: 'Escribí el mensaje.' })
  @MaxLength(LARGO_PLANTILLA, {
    message: `El mensaje puede tener hasta ${LARGO_PLANTILLA} caracteres.`,
  })
  plantillaCorreoSinCompras!: string;

  @IsBoolean({ message: 'Indicá si la campaña está activa.' })
  activa!: boolean;
}

/** Previsualizar un mensaje con datos de ejemplo, antes de guardarlo. */
export class VistaPreviaCampanaDto {
  @IsIn(Object.values(TipoMensajeCampana), {
    message: 'Elegí qué mensaje querés ver.',
  })
  tipo!: TipoMensajeCampana;

  @IsString({ message: 'Escribí el mensaje.' })
  @MaxLength(LARGO_PLANTILLA, {
    message: `El mensaje puede tener hasta ${LARGO_PLANTILLA} caracteres.`,
  })
  plantilla!: string;
}
