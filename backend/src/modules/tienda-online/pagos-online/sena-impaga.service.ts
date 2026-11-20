import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import type { Configuracion } from '../../../config/configuracion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import { plantillaPedidoCanceladoPorSenaImpaga } from '../../../integraciones/correo/plantillas/sena-pedido.plantilla';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { PagosOnlineService } from './pagos-online.service';
import { PedidosApartadosService } from './pedidos-apartados.service';

/** Cuántos pedidos se revisan por corrida. */
const LOTE_DE_PEDIDOS = 50;

/**
 * Cancela los pedidos cuya seña no se pagó dentro del plazo (y descarta los que el cliente compró
 * en la tienda y no terminó de pagar). Antes de cancelar cierra los cobros
 * que hubiera abiertos (consultando a MercadoPago, por si se pagó y el aviso no llegó), así una
 * seña pagada a último momento no se pierde y una orden abierta no se puede pagar después.
 * Es una acción automática: no tiene usuario.
 */
@Injectable()
export class SenaImpagaService {
  private readonly logger = new Logger(SenaImpagaService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly pedidos: PedidosService,
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
    private readonly correo: CorreoService,
    private readonly apartados: PedidosApartadosService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /**
   * Cancela los pedidos con la seña vencida y avisa a cada cliente. Devuelve cuántos canceló.
   * Un pedido que falla no frena a los demás: se reintenta en la próxima corrida.
   */
  async cancelarPedidosConSenaVencida(ahora = new Date()): Promise<number> {
    const vencidos = await this.pedidos.listarConSenaVencida(
      ahora,
      LOTE_DE_PEDIDOS,
    );
    let cancelados = 0;
    for (const vencido of vencidos) {
      try {
        // Un pedido que el cliente compró y no pagó no se cancela: se descarta, no hubo pedido.
        if (await this.pedidos.esApartado(vencido.id)) {
          await this.apartados.descartar(vencido.id, ahora);
          continue;
        }
        const cancelado = await this.cancelar(vencido.id, ahora);
        if (cancelado) {
          cancelados++;
          await this.avisarAlCliente(cancelado);
        }
      } catch (error) {
        this.logger.error(
          `No se pudo cancelar el pedido ${vencido.id} por seña impaga: se reintenta en la próxima corrida.`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    return cancelados;
  }

  private async cancelar(
    pedidoId: string,
    ahora: Date,
  ): Promise<Pedido | null> {
    for (const pago of await this.pagos.pendientesDelPedido(pedidoId)) {
      await this.pagosOnline.cerrarSiAbandonado(pago);
    }
    // Si el cierre de arriba acreditó la seña, el pedido ya no está pendiente y no se cancela.
    return this.dataSource.transaction((manager) =>
      this.pedidos.cancelarPorSenaImpaga(manager, pedidoId, ahora),
    );
  }

  private async avisarAlCliente(pedido: Pedido): Promise<void> {
    const persona = pedido.cliente.persona;
    if (!persona.email) return;
    try {
      await this.correo.enviar(
        plantillaPedidoCanceladoPorSenaImpaga({
          para: persona.email,
          nombre: persona.nombre,
          numeroPedido: pedido.numeroPedido,
          enlace: `${this.urlFrontend}/pedir-torta`,
        }),
      );
    } catch {
      // CorreoService ya registró el motivo; el pedido queda cancelado igual y visible en Mis Pedidos.
      this.logger.warn(
        `No se pudo avisar al cliente que el pedido N° ${pedido.numeroPedido} se canceló.`,
      );
    }
  }
}
