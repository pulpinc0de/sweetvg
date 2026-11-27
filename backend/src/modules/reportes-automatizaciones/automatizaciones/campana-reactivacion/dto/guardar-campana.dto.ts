import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { TipoMensajeCampana } from '../campana.calculos';
import {
  PORCENTAJE_CUPON_MAXIMO,
  PORCENTAJE_CUPON_MINIMO,
  SegmentoCampana,
} from '../entities/regla-cupon.entity';

const LARGO_PLANTILLA = 5000;

const MENSAJE_PORCENTAJE = `Escribí un porcentaje de ${PORCENTAJE_CUPON_MINIMO} a ${PORCENTAJE_CUPON_MAXIMO}.`;

/** El descuento del cupón de un grupo de clientes. */
export class ReglaCuponDto {
  @IsIn(Object.values(SegmentoCampana), {
    message: 'Elegí un grupo de clientes.',
  })
  segmento!: SegmentoCampana;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: MENSAJE_PORCENTAJE })
  @Min(PORCENTAJE_CUPON_MINIMO, { message: MENSAJE_PORCENTAJE })
  @Max(PORCENTAJE_CUPON_MAXIMO, { message: MENSAJE_PORCENTAJE })
  porcentajePrincipal!: number;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: MENSAJE_PORCENTAJE })
  @Min(PORCENTAJE_CUPON_MINIMO, { message: MENSAJE_PORCENTAJE })
  @Max(PORCENTAJE_CUPON_MAXIMO, { message: MENSAJE_PORCENTAJE })
  porcentajePrueba!: number;
}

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
  @Min(2, { message: 'El plazo de seguimiento es de al menos 2 días.' })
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

  @IsInt({ message: 'Escribí una cantidad entera de compras.' })
  @Min(2, { message: 'Un cliente frecuente tiene al menos 2 compras.' })
  @Max(100, { message: 'Escribí hasta 100 compras.' })
  comprasClienteFrecuente!: number;

  @IsInt({ message: 'Escribí una cantidad entera de días.' })
  @Min(1, { message: 'El recordatorio sale al menos 1 día antes.' })
  @Max(364, { message: 'Escribí hasta 364 días.' })
  diasRecordatorioCupon!: number;

  @IsArray({ message: 'Indicá el descuento de cada grupo de clientes.' })
  @ArrayMinSize(3, {
    message: 'Indicá el descuento de los tres grupos de clientes.',
  })
  @ArrayMaxSize(3, {
    message: 'Indicá el descuento de los tres grupos de clientes.',
  })
  @ValidateNested({ each: true })
  @Type(() => ReglaCuponDto)
  reglas!: ReglaCuponDto[];

  @IsBoolean({ message: 'Indicá si la campaña está activa.' })
  activa!: boolean;
}

/** El Administrador acepta la recomendación del reporte: ese porcentaje pasa a ser el principal. */
export class UsarRecomendadoDto {
  @IsIn(Object.values(SegmentoCampana), {
    message: 'Elegí un grupo de clientes.',
  })
  segmento!: SegmentoCampana;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: MENSAJE_PORCENTAJE })
  @Min(PORCENTAJE_CUPON_MINIMO, { message: MENSAJE_PORCENTAJE })
  @Max(PORCENTAJE_CUPON_MAXIMO, { message: MENSAJE_PORCENTAJE })
  porcentaje!: number;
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
