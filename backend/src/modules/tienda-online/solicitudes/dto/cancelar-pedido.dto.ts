import { IsIn } from 'class-validator';
import { NombreEstadoPedido } from '../../../pedidos-produccion/pedidos/entities/estado-pedido.entity';

/**
 * El cliente cancela confirmando lo que vio: el aviso de una cancelación sin cargo no es el de
 * una con seña que no se reintegra. Si el pedido cambió de estado mientras tanto, el servidor
 * no cancela y le pide que lo revise.
 */
export class CancelarPedidoDto {
  @IsIn(Object.values(NombreEstadoPedido), {
    message: 'No pudimos confirmar el estado del pedido. Actualizá la página.',
  })
  estadoVisto!: NombreEstadoPedido;
}
