import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import type { ProduccionVidriera } from '../stock-vidriera/entities/produccion-vidriera.entity';
import {
  repartirLibreFEFO,
  restarCantidades,
  sumarCantidades,
} from './cantidades';
import { ReservasInsumoService } from './reservas-insumo.service';
import { EstadoLote } from './entities/lote-insumo.entity';
import { TipoMovimientoInsumo } from './entities/movimiento-insumo.entity';
import { InsumosService } from './insumos.service';
import { cruzoElMinimo } from './inventario.calculos';
import { LotesService } from './lotes.service';
import { mensajeBajoMinimo } from './movimientos-insumo.service';

/** Cuánto hace falta de un insumo, en su propia unidad. */
export interface Consumo {
  insumoId: string;
  cantidad: number;
}

/** Lo que dejó un consumo: los avisos para mostrar y los insumos que cruzaron su mínimo. */
export interface ResultadoConsumo {
  avisos: string[];
  insumosBajoMinimo: string[];
}

/** Cómo queda un insumo frente a lo que se va a consumir. */
export interface ConsumoVerificado {
  insumoId: string;
  nombre: string;
  unidad: string;
  necesario: number;
  disponible: number;
  alcanza: boolean;
  /** Tiene lotes vencidos con saldo: no se usan y hay que darlos de baja. */
  tieneVencidos: boolean;
}

/**
 * Consumo de insumos por una elaboración (la producción de la vidriera): descuenta de los lotes
 * que vencen primero, sin usar los vencidos, y deja un movimiento por lote.
 */
@Injectable()
export class ConsumoInsumosService {
  constructor(
    private readonly insumos: InsumosService,
    private readonly lotes: LotesService,
    private readonly reservas: ReservasInsumoService,
  ) {}

  /** Si alcanza el stock de cada insumo, sin descontar nada (para mostrar antes de confirmar). */
  async verificar(consumos: Consumo[]): Promise<ConsumoVerificado[]> {
    const ids = consumos.map((c) => c.insumoId);
    const hoy = fechaLocalISO();
    const [insumos, stock, reservado, alertas] = await Promise.all([
      this.insumos.listarPorIds(ids),
      this.lotes.stockPorInsumo(ids, hoy),
      this.reservas.reservadoPorInsumo(ids, hoy),
      this.lotes.alertasDeVencimiento(ids, hoy, sumarDias(hoy, 0)),
    ]);
    const porId = new Map(insumos.map((i) => [i.id, i]));
    return consumos.map((c) => {
      const insumo = porId.get(c.insumoId)!;
      // Lo reservado para pedidos no está disponible para la vidriera.
      const disponible = Math.max(
        0,
        restarCantidades(
          stock.get(c.insumoId) ?? 0,
          reservado.get(c.insumoId) ?? 0,
        ),
      );
      return {
        insumoId: c.insumoId,
        nombre: insumo.nombre,
        unidad: insumo.unidadMedida.sigla,
        necesario: c.cantidad,
        disponible,
        alcanza: disponible >= c.cantidad,
        tieneVencidos: alertas.get(c.insumoId)?.vencidos ?? false,
      };
    });
  }

  /**
   * Descuenta los insumos dentro de la transacción en curso, con los lotes bloqueados. Si alguno
   * no alcanza, no descuenta nada e indica cuáles faltan y cuánto. Devuelve los avisos de los
   * insumos que cruzaron su mínimo: quien llama pide la cotización después de confirmar.
   */
  async consumir(
    manager: EntityManager,
    consumos: Consumo[],
    usuarioId: string,
    produccion: ProduccionVidriera,
  ): Promise<ResultadoConsumo> {
    const hoy = fechaLocalISO();
    const insumos = new Map(
      (await this.insumos.listarPorIds(consumos.map((c) => c.insumoId))).map(
        (i) => [i.id, i],
      ),
    );
    const planes = [];
    const faltantes: string[] = [];
    for (const consumo of consumos) {
      const insumo = insumos.get(consumo.insumoId)!;
      const libres = await this.reservas.libresParaConsumir(
        manager,
        consumo.insumoId,
        hoy,
      );
      const lotes = libres.map((l) => l.lote);
      const disponible = sumarCantidades(libres.map((l) => l.libre));
      const descuentos = repartirLibreFEFO(libres, consumo.cantidad);
      if (!descuentos) {
        faltantes.push(
          `${insumo.nombre}: faltan ${restarCantidades(consumo.cantidad, disponible)} ${insumo.unidadMedida.sigla}`,
        );
        continue;
      }
      planes.push({ insumo, lotes, descuentos, disponible, consumo });
    }
    if (faltantes.length > 0) {
      throw new ErrorDeNegocio(
        `No alcanzan los insumos. ${faltantes.join('; ')}.`,
        409,
      );
    }

    const avisos: string[] = [];
    const insumosBajoMinimo: string[] = [];
    const ahora = new Date();
    for (const { insumo, lotes, descuentos, disponible, consumo } of planes) {
      for (const descuento of descuentos) {
        await this.lotes.registrarMovimiento(manager, {
          lote: lotes.find((l) => l.id === descuento.loteId)!,
          tipoMovimiento: TipoMovimientoInsumo.EgresoConsumo,
          cantidad: descuento.cantidad,
          fechaHora: ahora,
          motivo: 'Producción de vidriera',
          usuario: { id: usuarioId } as Usuario,
          produccionVidriera: produccion,
        });
        await this.lotes.actualizarLote(manager, descuento.loteId, {
          cantidadRestante: descuento.restante,
          estado:
            descuento.restante === 0 ? EstadoLote.Agotado : EstadoLote.Vigente,
        });
      }
      const despues = restarCantidades(disponible, consumo.cantidad);
      if (cruzoElMinimo(disponible, despues, insumo.stockMinimo)) {
        avisos.push(mensajeBajoMinimo(insumo, despues));
        insumosBajoMinimo.push(insumo.id);
      }
    }
    return { avisos, insumosBajoMinimo };
  }
}
