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
import { OrdenPorFecha } from '../../../../common/utils/orden-por-fecha';
import { LIMITE_MAXIMO } from '../../../../common/utils/paginacion';
import { NombreEstadoPedido } from '../entities/estado-pedido.entity';
import { FiltrosDeFechaDto } from './filtros-de-fecha.dto';

export class BuscarPedidosDto extends FiltrosDeFechaDto {
  /** Número de pedido, nombre, apellido o teléfono del cliente. Vacío lista todos. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100, { message: 'Escribí como mucho 100 caracteres.' })
  busqueda?: string;

  @IsOptional()
  @IsIn(Object.values(NombreEstadoPedido), {
    message: 'Elegí un estado de la lista.',
  })
  estado?: NombreEstadoPedido;

  /** Por fecha de retiro (por defecto) o de compra: lo más reciente primero. */
  @IsOptional()
  @IsIn(Object.values(OrdenPorFecha), {
    message: 'Elegí cómo ordenar: por fecha de compra o por fecha de retiro.',
  })
  orden?: OrdenPorFecha;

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
