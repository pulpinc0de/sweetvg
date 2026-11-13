import { IsNumber, IsOptional, Max, Min } from 'class-validator';
import { DatosVentaDto } from './datos-venta.dto';

/** Vista previa de la venta: el servidor calcula los totales y, si se indica, el vuelto. */
export class CalcularVentaDto extends DatosVentaDto {
  /** Lo que entregó el cliente en efectivo, para mostrar el vuelto antes de confirmar. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Indicá cuánto dinero entregó el cliente.' },
  )
  @Min(0.01, { message: 'Indicá cuánto dinero entregó el cliente.' })
  @Max(99_999_999, { message: 'Revisá el monto: es demasiado alto.' })
  montoRecibido?: number;
}
