import { Type } from 'class-transformer';
import {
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

export const EstadoProveedor = {
  Activo: 'Activo',
  Inactivo: 'Inactivo',
} as const;
export type EstadoProveedor =
  (typeof EstadoProveedor)[keyof typeof EstadoProveedor];

export class BuscarProveedoresDto {
  /** Nombre o razón social (o una parte). Vacío lista a todos. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;

  @IsOptional()
  @IsIn(Object.values(EstadoProveedor))
  estado?: EstadoProveedor;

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
