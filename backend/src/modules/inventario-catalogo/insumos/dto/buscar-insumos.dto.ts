import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { LIMITE_MAXIMO } from '../../../../common/utils/paginacion';

export const EstadoInsumo = {
  Activo: 'Activo',
  Inactivo: 'Inactivo',
} as const;
export type EstadoInsumo = (typeof EstadoInsumo)[keyof typeof EstadoInsumo];

export class BuscarInsumosDto {
  /** Nombre del insumo o de su proveedor principal (o una parte). Vacío lista a todos. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;

  @IsOptional()
  @IsIn(Object.values(EstadoInsumo))
  estado?: EstadoInsumo;

  /** Solo los que están por debajo de su stock mínimo. */
  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === 'true' || value === true,
  )
  @IsBoolean()
  bajoStock?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LIMITE_MAXIMO)
  limite?: number;
}
