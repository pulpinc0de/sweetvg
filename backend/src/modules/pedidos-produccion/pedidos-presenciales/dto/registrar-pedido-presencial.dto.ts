import { Type } from 'class-transformer';
import {
  IsNotEmptyObject,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { CobroPresencialDto } from '../../../punto-venta/pagos/dto/cobro-presencial.dto';
import { PresupuestoPresencialDto } from './presupuesto-presencial.dto';

/** Registrar Pedido Personalizado Presencial: el pedido completo y el cobro de la seña. */
export class RegistrarPedidoPresencialDto extends PresupuestoPresencialDto {
  @IsUUID('all', { message: 'Elegí el cliente.' })
  clienteId!: string;

  /** Día de retiro, `AAAA-MM-DD`. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Elegí el día de retiro.' })
  fecha!: string;

  /** Hora de retiro, `HH:mm`. */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Elegí la hora de retiro.' })
  hora!: string;

  /** Temática y decoración (texto libre). */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(1000, { message: 'Usá hasta 1000 caracteres.' })
  tematica?: string;

  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(150, { message: 'Usá hasta 150 caracteres.' })
  dedicatoria?: string;

  /**
   * La seña que el operador le informó al cliente. Si el servidor calcula otra (por ejemplo,
   * porque cambió un precio mientras tanto), el pedido no se guarda.
   */
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Falta el monto de la seña.' })
  @Min(0.01, { message: 'Falta el monto de la seña.' })
  montoSenaInformado!: number;

  @IsNotEmptyObject({}, { message: 'Indicá cómo pagó la seña.' })
  @ValidateNested()
  @Type(() => CobroPresencialDto)
  cobro!: CobroPresencialDto;
}
