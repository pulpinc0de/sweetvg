import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { CarritoService } from '../carrito/carrito.service';
import { PagosOnlineService } from './pagos-online.service';

/** El cobro del saldo, listo para mandar al cliente al checkout. */
export interface SaldoIniciado {
  pedidoId: string;
  numeroPedido: number;
  montoSaldo: number;
  /** Dirección del checkout de la billetera virtual, a la que hay que enviar al cliente. */
  urlPago: string;
}

/** Pagar online el saldo de un pedido listo para retirar: el cliente, y solo sobre sus pedidos. */
@Injectable()
export class PagosSaldoService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly carrito: CarritoService,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
  ) {}

  /**
   * Deja listo el cobro del saldo, por lo que falta pagar según el servidor, y pide la orden a la
   * billetera virtual. Solo con el pedido listo para retirar y sin otro pago en curso. Si el
   * cliente reintenta, se reabre el mismo cobro.
   */
  async iniciar(usuarioId: string, pedidoId: string): Promise<SaldoIniciado> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const { pedido, pago } = await this.dataSource.transaction(
      async (manager) => {
        const { pedido, saldo } = await this.pedidos.tomarParaCobrarSaldo(
          manager,
          pedidoId,
          cliente.id,
        );
        const pago = await this.pagos.prepararPagoSaldoOnline(
          manager,
          pedido.id,
          saldo,
        );
        return { pedido, pago };
      },
    );

    const urlPago = await this.pagosOnline.iniciarCobroDeSaldo(
      pedido,
      pago,
      cliente.persona?.email ?? null,
    );
    return {
      pedidoId: pedido.id,
      numeroPedido: pedido.numeroPedido,
      montoSaldo: pago.monto,
      urlPago,
    };
  }
}
