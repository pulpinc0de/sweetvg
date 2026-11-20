import { Injectable, Logger } from '@nestjs/common';

type Oyente = (insumoId: string) => Promise<void>;

/**
 * Avisa que entró un lote nuevo de un insumo, para que los pedidos a los que les faltaba ese
 * insumo completen su reserva. Así el módulo de insumos no depende del de pedidos: los pedidos se
 * suscriben acá.
 */
@Injectable()
export class AvisosDeLoteNuevo {
  private readonly logger = new Logger(AvisosDeLoteNuevo.name);
  private readonly oyentes: Oyente[] = [];

  suscribir(oyente: Oyente): void {
    this.oyentes.push(oyente);
  }

  /** Se llama con el lote ya guardado: si un oyente falla, el lote queda igual. */
  async notificar(insumoId: string): Promise<void> {
    for (const oyente of this.oyentes) {
      try {
        await oyente(insumoId);
      } catch (error) {
        this.logger.error(
          'No se pudieron completar las reservas de los pedidos con el lote nuevo.',
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }
}
