import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { PagosOnlineService } from './pagos-online.service';

/**
 * Los pedidos que el cliente compra en la tienda quedan apartados (con sus insumos reservados)
 * mientras paga la seña. Si no la paga, se descartan sin dejar rastro: no hubo pedido.
 */
@Injectable()
export class PedidosApartadosService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
  ) {}

  /**
   * Descarta un pedido apartado. Antes cierra sus cobros abiertos consultando a MercadoPago: si la
   * seña se pagó y el aviso no había llegado, se acredita y el pedido no se descarta. Devuelve si
   * lo descartó.
   *
   * @param aunqueNoHayaVencido verdadero cuando el cliente empieza otra compra: la anterior se
   *   abandona aunque todavía estuviera dentro de la espera del pago.
   */
  async descartar(
    pedidoId: string,
    ahora: Date,
    aunqueNoHayaVencido = false,
  ): Promise<boolean> {
    for (const pago of await this.pagos.pendientesDelPedido(pedidoId)) {
      await this.pagosOnline.cerrarSiAbandonado(pago);
    }
    return this.dataSource.transaction(async (manager) => {
      const corresponde = await this.pedidos.tomarApartadoParaDescartar(
        manager,
        pedidoId,
        ahora,
        aunqueNoHayaVencido,
      );
      if (!corresponde) return false;
      if (
        !(await this.pagos.eliminarSinCompletarDelPedido(manager, pedidoId))
      ) {
        return false;
      }
      await this.pedidos.eliminarApartado(manager, pedidoId);
      return true;
    });
  }

  /** Descarta los pedidos que el cliente dejó apartados sin pagar, antes de que empiece otra compra. */
  async descartarLosDelCliente(clienteId: string, ahora: Date): Promise<void> {
    const apartados = await this.pedidos.apartadosDelCliente(
      this.dataSource.manager,
      clienteId,
    );
    for (const pedidoId of apartados) {
      await this.descartar(pedidoId, ahora, true);
    }
  }
}
