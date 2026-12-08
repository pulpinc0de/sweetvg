import { IsNumber, Min } from 'class-validator';
import { CrearSolicitudDto } from './crear-solicitud.dto';

/** El cliente compra su torta, su mesa dulce o ambas: lo que armó y la seña que vio en el resumen. */
export class ComprarPedidoDto extends CrearSolicitudDto {
  /**
   * La seña que el cliente vio en el resumen antes de confirmar. Si el servidor calcula otra (por
   * ejemplo, porque cambió un precio mientras tanto), no se compra y se le pide que revise.
   */
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Falta el monto de la seña.' })
  @Min(0.01, { message: 'Falta el monto de la seña.' })
  montoSenaInformado!: number;
}
