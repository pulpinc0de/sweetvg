import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Un piso tal como está mientras se arma la torta: todo puede faltar todavía. */
export class PisoParaRevisarDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  forma?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  formaPersonalizada?: string | null;

  @IsOptional()
  @IsNumber()
  pesoKg?: number | null;
}

/** Los pisos de una torta a medio armar, para avisar enseguida si no se pueden apilar así. */
export class RevisarArmadoDto {
  @IsArray({ message: 'Mandá los pisos de la torta.' })
  @ArrayMaxSize(5, { message: 'La torta puede tener hasta 5 pisos.' })
  @ValidateNested({ each: true })
  @Type(() => PisoParaRevisarDto)
  pisos!: PisoParaRevisarDto[];
}

/** Lo que hay que corregir en el armado, por campo (`pisos.1.pesoKg`). Vacío si está bien. */
export interface RevisionDeArmado {
  errores: Record<string, string[]>;
}
