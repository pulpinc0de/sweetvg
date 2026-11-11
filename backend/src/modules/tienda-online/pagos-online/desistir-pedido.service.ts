import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { CarritoService } from '../carrito/carrito.service';
import { PagosOnlineService } from './pagos-online.service';

/**
 * El cliente cancela un pedido confirmado. Si todavía espera la seña, antes de cancelar cierra
 * los cobros que hubiera abiertos (consultando a MercadoPago, por si se pagó y el aviso no
 * llegó): así una seña pagada no se pierde y una orden abierta no se puede pagar después.
 * Si ya está señado, la regla de plazo y de no reintegro la aplica `PedidosService`.
 */
@Injectable()
export class DesistirPedidoService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly carrito: CarritoService,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
  ) {}

  async desistir(
    usuarioId: string,
    pedidoId: string,
    estadoVisto: NombreEstadoPedido,
  ): Promise<void> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const pedido = await this.pedidos.buscarDelCliente(pedidoId, cliente.id);
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }
    // Un pedido que no espera la seña no se toca: la transacción de abajo da el mensaje que corresponde.
    if (pedido.estado.nombre === NombreEstadoPedido.PendienteDeSena) {
      for (const pago of await this.pagos.pendientesDelPedido(pedidoId)) {
        await this.pagosOnline.cerrarSiAbandonado(pago);
      }
    }
    await this.dataSource.transaction((manager) =>
      this.pedidos.cancelarPorElCliente(
        manager,
        pedidoId,
        cliente.id,
        usuarioId,
        new Date(),
        estadoVisto,
      ),
    );
  }
}
