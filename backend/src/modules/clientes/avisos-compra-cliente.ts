import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

type Oyente = (clienteId: string, manager: EntityManager) => Promise<void>;

/**
 * Avisa que un cliente acaba de comprar, dentro de la misma transacción de la compra. Así el módulo
 * de clientes no depende de quien lo escucha (la campaña de reactivación se suscribe acá) y lo que
 * haga el oyente queda junto con la compra: si la compra se deshace, también se deshace.
 */
@Injectable()
export class AvisosDeCompraCliente {
  private readonly oyentes: Oyente[] = [];

  suscribir(oyente: Oyente): void {
    this.oyentes.push(oyente);
  }

  async notificar(clienteId: string, manager: EntityManager): Promise<void> {
    for (const oyente of this.oyentes) await oyente(clienteId, manager);
  }
}
