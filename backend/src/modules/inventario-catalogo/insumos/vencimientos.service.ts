import { Injectable } from '@nestjs/common';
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
import { diasEntre } from './inventario.calculos';
import { LotesService } from './lotes.service';

/**
 * Consultar Lotes Próximos a Vencer, el aviso del inicio del panel y el proceso automático que
 * marca como vencidos los lotes cuya fecha pasó.
 */
@Injectable()
export class VencimientosService {
  constructor(
    private readonly lotes: LotesService,
    private readonly configuracion: ConfiguracionService,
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
  marcarLotesVencidos(): Promise<number> {
    return this.lotes.marcarVencidos(fechaLocalISO());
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
