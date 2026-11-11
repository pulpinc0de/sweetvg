import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ComprasService } from '../../../tienda-online/compras/compras.service';

/**
 * Disparador de los procesos automáticos. Solo decide cuándo corre cada uno: las reglas de
 * negocio viven en el servicio de cada módulo. Las acciones automáticas no tienen usuario.
 */
@Injectable()
export class TareasProgramadasService {
  private readonly logger = new Logger(TareasProgramadasService.name);
  private cerrandoCompras = false;

  constructor(private readonly compras: ComprasService) {}

  /** Cobros online que el cliente dejó sin terminar (ver `ComprasService.cerrarComprasAbandonadas`). */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async cerrarComprasAbandonadas(): Promise<void> {
    // Si una corrida tarda más de lo previsto, la siguiente espera: no se pisan.
    if (this.cerrandoCompras) return;
    this.cerrandoCompras = true;
    try {
      const revisados = await this.compras.cerrarComprasAbandonadas();
      if (revisados > 0) {
        this.logger.log(`Cobros abandonados revisados: ${revisados}.`);
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron cerrar los cobros abandonados.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.cerrandoCompras = false;
    }
  }
}
