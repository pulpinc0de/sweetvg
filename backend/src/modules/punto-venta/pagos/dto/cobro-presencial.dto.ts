import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Recortar } from '../../../../common/decorators/recortar.decorator';
import { NombreMedioPago } from '../entities/medio-pago.entity';
import { MEDIOS_PRESENCIALES, type MedioPresencial } from '../cobros.calculos';

/** Cómo pagó el cliente en el mostrador. El sistema no mueve el dinero: lo registra. */
export class CobroPresencialDto {
  @IsIn(MEDIOS_PRESENCIALES, {
    message: 'Elegí cómo pagó: efectivo, transferencia o QR.',
  })
  medioPago!: MedioPresencial;

  /** Solo en efectivo: lo que entregó el cliente, para calcular el vuelto. */
  @ValidateIf(
    (cobro: CobroPresencialDto) => cobro.medioPago === NombreMedioPago.Efectivo,
  )
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Indicá cuánto dinero entregó el cliente.' },
  )
  @Min(0.01, { message: 'Indicá cuánto dinero entregó el cliente.' })
  @Max(99_999_999, { message: 'Revisá el monto: es demasiado alto.' })
  montoRecibido?: number;

  /** Número de operación de la transferencia o del QR (opcional). */
  @IsOptional()
  @Recortar()
  @IsString({ message: 'Revisá este dato.' })
  @MaxLength(100, { message: 'Usá hasta 100 caracteres.' })
  comprobante?: string;
}
