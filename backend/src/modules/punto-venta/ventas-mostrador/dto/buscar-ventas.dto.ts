import { Type } from 'class-transformer';
import {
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
import { LIMITE_MAXIMO } from '../../../../common/utils/paginacion';
import { EstadoVenta } from '../../ventas/entities/venta.entity';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Buscar Venta Histórica: por número, cliente, fechas o estado. */
export class BuscarVentasDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El número de venta tiene que ser un número entero.' })
  @Min(1, { message: 'El número de venta tiene que ser un número entero.' })
  numero?: number;

  /** Nombre, apellido o teléfono del cliente. */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(100, { message: 'Usá hasta 100 caracteres.' })
  cliente?: string;

  @IsOptional()
  @Matches(FECHA, { message: 'Elegí una fecha válida.' })
  desde?: string;

  @IsOptional()
  @Matches(FECHA, { message: 'Elegí una fecha válida.' })
  hasta?: string;

  @IsOptional()
  @IsIn([EstadoVenta.Activa, EstadoVenta.Anulada], {
    message: 'Elegí un estado de la lista.',
  })
  estado?: typeof EstadoVenta.Activa | typeof EstadoVenta.Anulada;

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
