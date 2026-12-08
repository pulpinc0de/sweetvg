import { IsIn } from 'class-validator';
import { NombreEstadoPedido } from '../entities/estado-pedido.entity';

/**
 * El operador actúa sobre lo que vio en pantalla. Si mientras tanto el pedido cambió de estado
 * (por ejemplo, otro operador lo puso en producción), el servidor no hace nada y pide revisarlo.
 */
export class EstadoVistoDto {
  @IsIn(Object.values(NombreEstadoPedido), {
    message: 'No pudimos confirmar el estado del pedido. Actualizá la página.',
  })
  estadoVisto!: NombreEstadoPedido;
}
