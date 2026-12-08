import { Injectable, Logger } from '@nestjs/common';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import {
  EstadoVencimiento,
  type BuscarLotesPorVencerDto,
} from './dto/buscar-lotes-por-vencer.dto';
import type {
  LotePorVencer,
  ResumenVencimientos,
} from './dto/respuesta-insumo.dto';
import { AvisosDeStockBajo } from './avisos-stock-bajo';
import { sumarCantidades } from './cantidades';
import { InsumosService } from './insumos.service';
import { cruzoElMinimo, diasEntre } from './inventario.calculos';
import { LotesService } from './lotes.service';
import { DataSource } from 'typeorm';
import { ReservasInsumoService } from './reservas-insumo.service';

/**
 * Consultar Lotes Próximos a Vencer, el aviso del inicio del panel y el proceso automático que
 * marca como vencidos los lotes cuya fecha pasó.
 */
@Injectable()
export class VencimientosService {
  private readonly logger = new Logger(VencimientosService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly lotes: LotesService,
    private readonly configuracion: ConfiguracionService,
    private readonly insumos: InsumosService,
    private readonly avisosDeStockBajo: AvisosDeStockBajo,
    private readonly reservas: ReservasInsumoService,
  ) {}

  /** Lotes con saldo vencidos o que vencen dentro de los días de alerta, del más cercano al más lejano. */
  async lotesPorVencer(
    filtros: BuscarLotesPorVencerDto,
  ): Promise<LotePorVencer[]> {
    const { hoy, limite } = await this.periodo();
    const lotes = await this.lotes.conVencimientoProximo({
      hoy,
      limite,
      insumoId: filtros.insumoId,
      proveedorId: filtros.proveedorId,
      vencidos:
        filtros.estado === undefined
          ? undefined
          : filtros.estado === EstadoVencimiento.Vencido,
    });
    return lotes.map((lote) => {
      const dias = diasEntre(hoy, lote.fechaVencimiento!);
      return {
        loteId: lote.id,
        insumo: { id: lote.insumo.id, nombre: lote.insumo.nombre },
        unidad: lote.insumo.unidadMedida.sigla,
        proveedor: lote.proveedor
          ? { id: lote.proveedor.id, nombre: lote.proveedor.nombre }
          : null,
        fechaIngreso: lote.fechaIngreso,
        fechaVencimiento: lote.fechaVencimiento!,
        diasParaVencer: dias,
        situacion: dias < 0 ? 'Vencido' : 'PorVencer',
        cantidadRestante: lote.cantidadRestante,
      };
    });
  }

  /** Cuántos lotes están por vencer y cuántos vencidos (con saldo), para el aviso del panel. */
  async resumen(): Promise<ResumenVencimientos> {
    const { diasAlerta } = await this.periodo();
    const lotes = await this.lotesPorVencer({});
    return {
      porVencer: lotes.filter((l) => l.situacion === 'PorVencer').length,
      vencidos: lotes.filter((l) => l.situacion === 'Vencido').length,
      diasAlerta,
    };
  }

  /** Proceso automático: pasa a "Vencido" los lotes vigentes cuya fecha ya pasó. */
  async marcarLotesVencidos(): Promise<number> {
    const hoy = fechaLocalISO();
    const { cantidad, saldoPorInsumo, loteIds } =
      await this.lotes.marcarVencidos(hoy);
    // Lo reservado en un lote vencido pasa a otro lote del insumo (o queda faltando).
    await this.dataSource.transaction((manager) =>
      this.reservas.reubicarDeLotes(manager, loteIds),
    );
    const ids = [...saldoPorInsumo.keys()];
    if (ids.length === 0) return cantidad;

    // Si lo que venció dejó a un insumo por debajo de su mínimo, también es un cruce (MI-02).
    const [insumos, stock] = await Promise.all([
      this.insumos.listarPorIds(ids),
      this.lotes.stockPorInsumo(ids, hoy),
    ]);
    const cruzaron = insumos
      .filter((insumo) => {
        const ahora = stock.get(insumo.id) ?? 0;
        const antes = sumarCantidades([
          ahora,
          saldoPorInsumo.get(insumo.id) ?? 0,
        ]);
        return insumo.activo && cruzoElMinimo(antes, ahora, insumo.stockMinimo);
      })
      .map((insumo) => insumo.id);
    for (const aviso of await this.avisosDeStockBajo.notificar(cruzaron)) {
      this.logger.log(aviso);
    }
    return cantidad;
  }

  private async periodo() {
    const hoy = fechaLocalISO();
    const { diasAlertaVencimiento } = await this.configuracion.obtener();
    return {
      hoy,
      limite: sumarDias(hoy, diasAlertaVencimiento),
      diasAlerta: diasAlertaVencimiento,
    };
  }
}
