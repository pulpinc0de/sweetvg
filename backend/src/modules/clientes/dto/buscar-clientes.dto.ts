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
import { Recortar } from '../../../common/decorators/recortar.decorator';
import { LIMITE_MAXIMO } from '../../../common/utils/paginacion';
import { EstadoCliente } from '../entities/cliente.entity';

export class BuscarClientesDto {
  /** Nombre, apellido, teléfono o correo. Vacío lista a todos. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  busqueda?: string;

  @IsOptional()
  @IsIn(Object.values(EstadoCliente))
  estado?: EstadoCliente;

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
