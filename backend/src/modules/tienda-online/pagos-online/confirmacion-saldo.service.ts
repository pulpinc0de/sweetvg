import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EntityManager } from 'typeorm';
import { formatearMonto } from '../../../common/utils/dinero';
import type { Configuracion } from '../../../config/configuracion';
import type { OrdenExterna } from '../../../integraciones/mercadopago/mercadopago.service';
import {
  plantillaSaldoAcreditado,
  plantillaSaldoParaRevisar,
} from '../../../integraciones/correo/plantillas/saldo-pedido.plantilla';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { Pago } from '../../punto-venta/pagos/entities/pago.entity';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { AvisosDeSena } from './confirmacion-sena.service';

/**
 * Qué pasa cuando MercadoPago avisa que se pagó el saldo de un pedido listo: el pago queda
 * acreditado y se le confirma al cliente. El pedido sigue listo hasta que el local confirma la
 * entrega. Si el pago no se puede aplicar solo, se alerta al Administrador.
 */
@Injectable()
export class ConfirmacionDeSaldoService {
  private readonly logger = new Logger(ConfirmacionDeSaldoService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** El saldo se acreditó por el monto esperado. El pago queda completado en todos los casos: el dinero se cobró. */
  async confirmar(
    manager: EntityManager,
    pago: Pago,
    pedidoId: string,
    idOrden: string,
  ): Promise<AvisosDeSena> {
    await this.pagos.completar(manager, pago, idOrden);
    const pedido = await this.pedidos.cargarCompleto(manager, pedidoId);
    if (pedido.estado.nombre === NombreEstadoPedido.Cancelado) {
      this.logger.error(
        `Se acreditó el saldo del pedido N° ${pedido.numeroPedido}, que está cancelado. Revisarlo a mano.`,
      );
      return this.alertaParaRevisar(
        pedido,
        `Se acreditó el pago del saldo (${formatearMonto(pago.monto)}), pero el pedido está cancelado. Hay que contactar al cliente para resolverlo.`,
      );
    }
    const persona = pedido.cliente.persona;
    return {
      alCliente: persona.email
        ? plantillaSaldoAcreditado({
            para: persona.email,
            nombre: persona.nombre,
            numeroPedido: pedido.numeroPedido,
            monto: pago.monto,
            retiro: pedido.fechaEntregaComprometida,
            enlace: `${this.urlFrontend}/pedido/${pedido.id}`,
          })
        : null,
      alAdministrador: null,
    };
  }

  /** MercadoPago acreditó un monto distinto al del saldo: no se confirma y se alerta al Administrador. */
  async montoDistinto(
    manager: EntityManager,
    pago: Pago,
    pedidoId: string,
    orden: OrdenExterna,
  ): Promise<AvisosDeSena> {
    this.logger.error(
      `La orden ${orden.id} de MercadoPago acredita un monto distinto al del saldo (esperado ${pago.monto}, acreditado ${orden.montoPagado}). No se confirmó el pago.`,
    );
    const pedido = await this.pedidos.cargarCompleto(manager, pedidoId);
    return this.alertaParaRevisar(
      pedido,
      `MercadoPago acreditó ${formatearMonto(orden.montoPagado)} y el saldo esperado era ${formatearMonto(pago.monto)}. El pago no se tomó como saldo: revisalo en MercadoPago (orden N° ${orden.id}) antes de entregar el pedido.`,
    );
  }

  private alertaParaRevisar(pedido: Pedido, motivo: string): AvisosDeSena {
    const persona = pedido.cliente.persona;
    return {
      alCliente: null,
      alAdministrador: (administrador) =>
        plantillaSaldoParaRevisar({
          para: administrador.email,
          nombre: administrador.nombre,
          numeroPedido: pedido.numeroPedido,
          cliente: `${persona.nombre} ${persona.apellido}`,
          telefono: persona.telefono,
          motivo,
        }),
    };
  }
}
