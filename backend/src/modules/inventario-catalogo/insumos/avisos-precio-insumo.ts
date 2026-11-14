import { Injectable, Logger } from '@nestjs/common';

type Oyente = (insumoId: string, usuarioId: string | null) => Promise<void>;

/**
 * Avisa que cambió el precio vigente de un insumo, para que quien dependa de él (el costo de los
 * productos) se recalcule. Así el módulo de insumos no depende del de productos: los productos se
 * suscriben acá.
 */
@Injectable()
export class AvisosDePrecioInsumo {
  private readonly logger = new Logger(AvisosDePrecioInsumo.name);
  private readonly oyentes: Oyente[] = [];

  suscribir(oyente: Oyente): void {
    this.oyentes.push(oyente);
  }

  /**
   * Se llama después de guardar el precio nuevo. Si un oyente falla, el precio ya quedó guardado:
   * se registra el problema y no se deshace la entrada del lote.
   */
  async notificar(insumoId: string, usuarioId: string | null): Promise<void> {
    for (const oyente of this.oyentes) {
      try {
        await oyente(insumoId, usuarioId);
      } catch (error) {
        this.logger.error(
          'No se pudo actualizar el costo de los productos tras un cambio de precio.',
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }
}
