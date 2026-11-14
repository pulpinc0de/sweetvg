import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CampanaReactivacionService } from '../campana-reactivacion/campana-reactivacion.service';
import { VencimientosService } from '../../../inventario-catalogo/insumos/vencimientos.service';
import { VencimientoDeSolicitudesService } from '../../../pedidos-produccion/solicitudes-negocio/vencimiento-solicitudes.service';
import { ComprasService } from '../../../tienda-online/compras/compras.service';
import { SenaImpagaService } from '../../../tienda-online/pagos-online/sena-impaga.service';

/**
 * Disparador de los procesos automáticos. Solo decide cuándo corre cada uno: las reglas de
 * negocio viven en el servicio de cada módulo. Las acciones automáticas no tienen usuario.
 */
@Injectable()
export class TareasProgramadasService {
  private readonly logger = new Logger(TareasProgramadasService.name);
  private cerrandoCompras = false;
  private venciendoSolicitudes = false;
  private cancelandoPedidos = false;
  private venciendoLotes = false;
  private revisandoCampana = false;
  private cerrandoSeguimientos = false;

  constructor(
    private readonly compras: ComprasService,
    private readonly vencimiento: VencimientoDeSolicitudesService,
    private readonly senaImpaga: SenaImpagaService,
    private readonly vencimientosDeLotes: VencimientosService,
    private readonly campana: CampanaReactivacionService,
  ) {}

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

  /** Solicitudes que el negocio no respondió a tiempo (ver `VencimientoDeSolicitudesService`). */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async vencerSolicitudesSinRespuesta(): Promise<void> {
    if (this.venciendoSolicitudes) return;
    this.venciendoSolicitudes = true;
    try {
      const vencidas = await this.vencimiento.vencerSolicitudesSinRespuesta();
      if (vencidas > 0) {
        this.logger.log(
          `Solicitudes vencidas por falta de respuesta: ${vencidas}.`,
        );
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron vencer las solicitudes sin respuesta.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.venciendoSolicitudes = false;
    }
  }

  /** Pedidos cuya seña no se pagó dentro del plazo (ver `SenaImpagaService`). */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async cancelarPedidosConSenaVencida(): Promise<void> {
    if (this.cancelandoPedidos) return;
    this.cancelandoPedidos = true;
    try {
      const cancelados = await this.senaImpaga.cancelarPedidosConSenaVencida();
      if (cancelados > 0) {
        this.logger.log(`Pedidos cancelados por seña impaga: ${cancelados}.`);
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron cancelar los pedidos con la seña vencida.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.cancelandoPedidos = false;
    }
  }

  /**
   * Lotes de insumos cuya fecha de vencimiento pasó (ver `VencimientosService`). Corre cada hora:
   * el stock ya no cuenta un lote vencido aunque todavía no se haya marcado, así que esto solo
   * deja el estado al día.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async marcarLotesVencidos(): Promise<void> {
    if (this.venciendoLotes) return;
    this.venciendoLotes = true;
    try {
      const vencidos = await this.vencimientosDeLotes.marcarLotesVencidos();
      if (vencidos > 0) {
        this.logger.log(`Lotes de insumos vencidos: ${vencidos}.`);
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron marcar los lotes vencidos.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.venciendoLotes = false;
    }
  }

  /**
   * MI-03: cada 5 minutos se fija si a la campaña de reactivación le toca correr (día y hora
   * configurados). Corre una sola vez por semana, y solo si está activa.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async ejecutarCampanaDeReactivacion(): Promise<void> {
    if (this.revisandoCampana) return;
    this.revisandoCampana = true;
    try {
      const resultado = await this.campana.ejecutarSiCorresponde();
      if (resultado) this.logger.log(resultado.mensaje);
    } catch (error) {
      this.logger.error(
        'No se pudo ejecutar la campaña de reactivación.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.revisandoCampana = false;
    }
  }

  /** MI-03: los contactos que pasaron el plazo de seguimiento sin comprar pasan a "No respondió". */
  @Cron(CronExpression.EVERY_HOUR)
  async cerrarSeguimientosDeCampana(): Promise<void> {
    if (this.cerrandoSeguimientos) return;
    this.cerrandoSeguimientos = true;
    try {
      const cerrados = await this.campana.cerrarSeguimientosVencidos();
      if (cerrados > 0) {
        this.logger.log(`Campaña de reactivación: ${cerrados} sin respuesta.`);
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron cerrar los seguimientos de la campaña.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.cerrandoSeguimientos = false;
    }
  }
}
