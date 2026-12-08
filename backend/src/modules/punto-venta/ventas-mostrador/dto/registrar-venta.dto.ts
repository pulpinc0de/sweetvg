import { Type } from 'class-transformer';
import {
  IsNotEmptyObject,
  IsNumber,
  Min,
  ValidateNested,
} from 'class-validator';
import { CobroPresencialDto } from '../../pagos/dto/cobro-presencial.dto';
import { DatosVentaDto } from './datos-venta.dto';

/** Registrar Venta en Vidriera: lo vendido y cómo pagó el cliente. */
export class RegistrarVentaDto extends DatosVentaDto {
  /**
   * El total que el operador le informó al cliente. Si el servidor calcula otro (por ejemplo,
   * porque cambió un precio mientras tanto), la venta no se registra.
   */
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Falta el total de la venta.' })
  @Min(0.01, { message: 'Falta el total de la venta.' })
  totalInformado!: number;

  @IsNotEmptyObject({}, { message: 'Indicá cómo pagó el cliente.' })
  @ValidateNested()
  @Type(() => CobroPresencialDto)
  cobro!: CobroPresencialDto;
}
