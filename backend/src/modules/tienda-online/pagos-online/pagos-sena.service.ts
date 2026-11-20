import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import {
  EstadoPago,
  TipoPago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { CarritoService } from '../carrito/carrito.service';
import { PagosOnlineService } from './pagos-online.service';

/** El cobro de la seña, listo para mandar al cliente al checkout. */
export interface SenaIniciada {
  pedidoId: string;
  numeroPedido: number;
  montoSena: number;
  /** Dirección del checkout de la billetera virtual, a la que hay que enviar al cliente. */
  urlPago: string;
}

/** Pagar la seña de un pedido confirmado por el negocio: el cliente, y solo sobre sus pedidos. */
@Injectable()
export class PagosSenaService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly carrito: CarritoService,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
    private readonly configuracion: ConfiguracionService,
  ) {}

  /**
   * Deja listo el cobro de la seña y pide la orden a la billetera virtual. Solo se puede si el
   * pedido espera la seña y el plazo no venció. Si MercadoPago no responde, el pedido sigue
   * pendiente y el cliente puede reintentar.
   */
  async iniciar(usuarioId: string, pedidoId: string): Promise<SenaIniciada> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const { minutosEsperaPago } = await this.configuracion.obtener();
    const ahora = new Date();

    const { pedido, pago } = await this.dataSource.transaction(
      async (manager) => {
        const pedido = await this.pedidos.tomarParaCobrarSena(
          manager,
          pedidoId,
          cliente.id,
          ahora,
        );
        // Si es un pedido que compró en la tienda, cada intento le da de nuevo toda la espera.
        await this.pedidos.extenderApartado(
          manager,
          pedido.id,
          new Date(ahora.getTime() + minutosEsperaPago * 60_000),
        );
        const pago = await this.pagos.prepararPagoSena(manager, pedido);
        return { pedido, pago };
      },
    );

    const urlPago = await this.pagosOnline.iniciarCobroDeSena(
      pedido,
      pago,
      cliente.persona?.email ?? null,
    );
    return {
      pedidoId: pedido.id,
      numeroPedido: pedido.numeroPedido,
      montoSena: pago.monto,
      urlPago,
    };
  }

  /** Cuando la confirmación del pago no llegó: consulta a la billetera virtual cómo quedó. */
  async verificar(usuarioId: string, pedidoId: string): Promise<void> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const pedido = await this.pedidos.buscarDelCliente(pedidoId, cliente.id);
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }
    const pendiente = pedido.pagos.find(
      (p) =>
        p.tipo === TipoPago.Sena &&
        p.estado === EstadoPago.PendienteConfirmacion,
    );
    if (pendiente) await this.pagosOnline.verificarEstado(pendiente);
  }
}
