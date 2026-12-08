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
import { TipoPago } from '../../pagos/entities/pago.entity';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Lo que se cobra de un pedido: la seña o el saldo. */
export const CONCEPTOS_DE_COBRO = [TipoPago.Sena, TipoPago.Saldo] as const;

/** Buscar los cobros de pedidos personalizados: por número de pedido, cliente, fechas o concepto. */
export class BuscarCobrosDePedidosDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El número de pedido tiene que ser un número entero.' })
  @Min(1, { message: 'El número de pedido tiene que ser un número entero.' })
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
  @IsIn(CONCEPTOS_DE_COBRO, { message: 'Elegí seña o saldo.' })
  concepto?: (typeof CONCEPTOS_DE_COBRO)[number];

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
