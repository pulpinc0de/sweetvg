import { IsNumber, Min } from 'class-validator';
import { CobroPresencialDto } from './cobro-presencial.dto';

/** Registrar Cobro de Seña o Saldo Final Presencial. */
export class RegistrarCobroDto extends CobroPresencialDto {
  /**
   * El monto que el operador le informó al cliente. Si el servidor calcula otro (por ejemplo,
   * porque mientras tanto se registró otro pago), el cobro no se registra.
   */
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Falta el monto a cobrar.' })
  @Min(0.01, { message: 'Falta el monto a cobrar.' })
  montoACobrar!: number;
}
