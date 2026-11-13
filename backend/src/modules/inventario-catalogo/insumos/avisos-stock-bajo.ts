import { Injectable, Logger } from '@nestjs/common';

/** Recibe los insumos que acaban de cruzar su mínimo y devuelve avisos para mostrar en pantalla. */
type Oyente = (insumoIds: string[]) => Promise<string[]>;

/**
 * Avisa que uno o más insumos acaban de quedar por debajo de su stock mínimo, para que la
 * cotización automática (MI-02) le pida precio al proveedor. Así el módulo de insumos no depende
 * de las automatizaciones: ellas se suscriben acá.
 */
@Injectable()
export class AvisosDeStockBajo {
  private readonly logger = new Logger(AvisosDeStockBajo.name);
  private readonly oyentes: Oyente[] = [];

  suscribir(oyente: Oyente): void {
    this.oyentes.push(oyente);
  }

  /**
   * Se llama después de guardar el movimiento. Si un oyente falla, el movimiento ya quedó
   * registrado: se anota el problema y se avisa en pantalla, sin deshacer nada.
   */
  async notificar(insumoIds: string[]): Promise<string[]> {
    if (insumoIds.length === 0) return [];
    const avisos: string[] = [];
    for (const oyente of this.oyentes) {
      try {
        avisos.push(...(await oyente(insumoIds)));
      } catch (error) {
        this.logger.error(
          'No se pudo pedir la cotización automática tras un stock bajo.',
          error instanceof Error ? error.stack : undefined,
        );
        avisos.push(
          'No se pudo pedir la cotización al proveedor en este momento. Pedila por tu cuenta.',
        );
      }
    }
    return avisos;
  }
}
