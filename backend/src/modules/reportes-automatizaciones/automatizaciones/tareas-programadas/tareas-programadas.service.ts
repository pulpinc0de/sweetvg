import { RondasCotizacionService } from '../cotizaciones-automaticas/rondas-cotizacion.service';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CampanaReactivacionService } from '../campana-reactivacion/campana-reactivacion.service';
import { VencimientosService } from '../../../inventario-catalogo/insumos/vencimientos.service';
import { ComprasService } from '../../../tienda-online/compras/compras.service';
import { PedidosApartadosService } from '../../../tienda-online/pagos-online/pedidos-apartados.service';

/**
 * Disparador de los procesos automáticos. Solo decide cuándo corre cada uno: las reglas de
 * negocio viven en el servicio de cada módulo. Las acciones automáticas no tienen usuario.
 */
@Injectable()
export class TareasProgramadasService {
  private readonly logger = new Logger(TareasProgramadasService.name);
  private cerrandoCompras = false;
  private descartandoPedidos = false;
  private venciendoLotes = false;
  private revisandoCampana = false;
  private recordandoCupones = false;
  private cerrandoSeguimientos = false;
  private cerrandoCotizaciones = false;

  constructor(
    private readonly compras: ComprasService,
    private readonly apartados: PedidosApartadosService,
    private readonly vencimientosDeLotes: VencimientosService,
    private readonly campana: CampanaReactivacionService,
    private readonly cotizaciones: RondasCotizacionService,
  ) {}

  /** Cotizaciones a proveedores cuyo plazo para responder venció (ver `RondasCotizacionService`). */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async cerrarCotizacionesVencidas(): Promise<void> {
    if (this.cerrandoCotizaciones) return;
    this.cerrandoCotizaciones = true;
    try {
      const cerradas = await this.cotizaciones.cerrarVencidas();
      if (cerradas > 0) {
        this.logger.log(
          `Cotizaciones cerradas por plazo vencido: ${cerradas}.`,
        );
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron cerrar las cotizaciones vencidas.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.cerrandoCotizaciones = false;
    }
  }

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

  /** Compras de pedidos cuya seña no se pagó dentro de la espera (ver `PedidosApartadosService`). */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async descartarPedidosSinPagar(): Promise<void> {
    if (this.descartandoPedidos) return;
    this.descartandoPedidos = true;
    try {
      const descartados = await this.apartados.descartarVencidos();
      if (descartados > 0) {
        this.logger.log(`Pedidos sin pagar descartados: ${descartados}.`);
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron descartar los pedidos sin pagar.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.descartandoPedidos = false;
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

  /**
   * MI-03: cada hora les recuerda el cupón a los clientes que todavía no lo usaron y a los que les
   * faltan pocos días para que venza (una sola vez por cupón).
   */
  @Cron(CronExpression.EVERY_HOUR)
  async recordarCuponesDeCampana(): Promise<void> {
    if (this.recordandoCupones) return;
    this.recordandoCupones = true;
    try {
      const enviados = await this.campana.enviarRecordatorios();
      if (enviados > 0) {
        this.logger.log(
          `Campaña de reactivación: ${enviados} recordatorios de cupón enviados.`,
        );
      }
    } catch (error) {
      this.logger.error(
        'No se pudieron enviar los recordatorios de los cupones.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.recordandoCupones = false;
    }
  }
}
