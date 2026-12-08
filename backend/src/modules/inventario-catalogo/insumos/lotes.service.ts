import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, type EntityManager, Repository } from 'typeorm';
import { sumarCantidades } from './cantidades';
import { EstadoLote, LoteInsumo } from './entities/lote-insumo.entity';
import { MovimientoInsumo } from './entities/movimiento-insumo.entity';

/** Qué lotes vencidos o por vencer buscar. */
export interface CriterioVencimientos {
  /** Fecha de hoy (`AAAA-MM-DD`). */
  hoy: string;
  /** Hasta qué fecha un lote cuenta como "por vencer" (`AAAA-MM-DD`). */
  limite: string;
  insumoId?: string;
  proveedorId?: string;
  /** Solo los vencidos (`true`), solo los por vencer (`false`) o ambos. */
  vencidos?: boolean;
}

/**
 * Acceso a los lotes de insumos, sus movimientos y el historial de precios. El stock actual y
 * el precio vigente no se guardan: se calculan acá.
 */
@Injectable()
export class LotesService {
  constructor(
    @InjectRepository(LoteInsumo)
    private readonly lotes: Repository<LoteInsumo>,
  ) {}

  /**
   * Stock actual de cada insumo: la suma de lo que les queda a sus lotes vigentes que no vencieron.
   * Un lote que venció hoy a la medianoche ya no cuenta, aunque el proceso automático todavía no
   * lo haya marcado como vencido.
   */
  async stockPorInsumo(
    insumoIds: string[],
    hoy: string,
  ): Promise<Map<string, number>> {
    if (insumoIds.length === 0) return new Map();
    const filas = await this.lotes
      .createQueryBuilder('lote')
      .select('lote.insumoId', 'insumoId')
      .addSelect('COALESCE(SUM(lote.cantidadRestante), 0)', 'stock')
      .where('lote.insumoId IN (:...insumoIds)', { insumoIds })
      .andWhere('lote.estado = :vigente', { vigente: EstadoLote.Vigente })
      .andWhere(
        '(lote.fechaVencimiento IS NULL OR lote.fechaVencimiento >= :hoy)',
        { hoy },
      )
      .groupBy('lote.insumoId')
      .getRawMany<{ insumoId: string; stock: string }>();
    return new Map(filas.map((f) => [f.insumoId, Number(f.stock)]));
  }

  /** Precio vigente de cada insumo: el del último lote ingresado. Sin lotes, no figura. */
  async precioVigentePorInsumo(
    insumoIds: string[],
  ): Promise<Map<string, number>> {
    if (insumoIds.length === 0) return new Map();
    const filas = await this.lotes
      .createQueryBuilder('lote')
      .distinctOn(['lote.insumoId'])
      .select('lote.insumoId', 'insumoId')
      .addSelect('lote.precioUnitarioCompra', 'precio')
      .where('lote.insumoId IN (:...insumoIds)', { insumoIds })
      .orderBy('lote.insumoId')
      .addOrderBy('lote.fechaIngreso', 'DESC')
      .getRawMany<{ insumoId: string; precio: string }>();
    return new Map(filas.map((f) => [f.insumoId, Number(f.precio)]));
  }

  /** Lo comprado entre dos instantes: cada lote ingresado, con lo que se pagó por él. */
  async comprasEntre(
    desde: Date,
    hasta: Date,
  ): Promise<{ fechaIngreso: Date; monto: number }[]> {
    const lotes = await this.lotes.find({
      where: { fechaIngreso: Between(desde, hasta) },
    });
    return lotes.map((lote) => ({
      fechaIngreso: lote.fechaIngreso,
      monto:
        Math.round(lote.cantidadInicial * lote.precioUnitarioCompra * 100) /
        100,
    }));
  }

  async tieneLotes(insumoId: string): Promise<boolean> {
    return this.lotes.existsBy({ insumo: { id: insumoId } });
  }

  /** Los lotes del insumo que todavía tienen saldo (vigentes o vencidos), del que vence antes al último. */
  lotesConSaldo(insumoId: string): Promise<LoteInsumo[]> {
    return this.lotes
      .createQueryBuilder('lote')
      .leftJoinAndSelect('lote.proveedor', 'proveedor')
      .where('lote.insumoId = :insumoId', { insumoId })
      .andWhere('lote.cantidadRestante > 0')
      .andWhere('lote.estado != :agotado', { agotado: EstadoLote.Agotado })
      .orderBy('lote.fechaVencimiento', 'ASC', 'NULLS LAST')
      .addOrderBy('lote.fechaIngreso', 'ASC')
      .getMany();
  }

  /**
   * Los lotes de donde se puede consumir, en orden FEFO (el que vence primero, primero; los que
   * no vencen, al final; a igual vencimiento, el más viejo), bloqueados hasta el final de la
   * transacción para que dos salidas simultáneas no descuenten el mismo saldo.
   */
  vigentesParaConsumir(
    manager: EntityManager,
    insumoId: string,
    hoy: string,
  ): Promise<LoteInsumo[]> {
    return manager
      .getRepository(LoteInsumo)
      .createQueryBuilder('lote')
      .setLock('pessimistic_write')
      .where('lote.insumoId = :insumoId', { insumoId })
      .andWhere('lote.estado = :vigente', { vigente: EstadoLote.Vigente })
      .andWhere('lote.cantidadRestante > 0')
      .andWhere(
        '(lote.fechaVencimiento IS NULL OR lote.fechaVencimiento >= :hoy)',
        { hoy },
      )
      .orderBy('lote.fechaVencimiento', 'ASC', 'NULLS LAST')
      .addOrderBy('lote.fechaIngreso', 'ASC')
      .getMany();
  }

  /** El lote con su insumo, bloqueado hasta el final de la transacción. */
  bloquearLote(
    manager: EntityManager,
    loteId: string,
  ): Promise<LoteInsumo | null> {
    return manager
      .getRepository(LoteInsumo)
      .createQueryBuilder('lote')
      .setLock('pessimistic_write', undefined, ['lote'])
      .innerJoinAndSelect('lote.insumo', 'insumo')
      .where('lote.id = :loteId', { loteId })
      .getOne();
  }

  crearLote(
    manager: EntityManager,
    datos: Partial<LoteInsumo>,
  ): Promise<LoteInsumo> {
    const repositorio = manager.getRepository(LoteInsumo);
    return repositorio.save(repositorio.create(datos));
  }

  async actualizarLote(
    manager: EntityManager,
    loteId: string,
    datos: Pick<LoteInsumo, 'cantidadRestante' | 'estado'>,
  ): Promise<void> {
    await manager.getRepository(LoteInsumo).update(loteId, datos);
  }

  async registrarMovimiento(
    manager: EntityManager,
    datos: Partial<MovimientoInsumo>,
  ): Promise<void> {
    const repositorio = manager.getRepository(MovimientoInsumo);
    await repositorio.save(repositorio.create(datos));
  }

  /** Lotes con saldo vencidos o que vencen hasta `limite`, del que vence antes al último. */
  conVencimientoProximo(criterio: CriterioVencimientos): Promise<LoteInsumo[]> {
    const consulta = this.lotes
      .createQueryBuilder('lote')
      .innerJoinAndSelect('lote.insumo', 'insumo')
      .innerJoinAndSelect('insumo.unidadMedida', 'unidad')
      .leftJoinAndSelect('lote.proveedor', 'proveedor')
      .where('lote.cantidadRestante > 0')
      .andWhere('lote.estado != :agotado', { agotado: EstadoLote.Agotado })
      .andWhere('insumo.activo = true')
      .andWhere('lote.fechaVencimiento IS NOT NULL')
      .andWhere('lote.fechaVencimiento <= :limite', {
        limite: criterio.limite,
      });
    if (criterio.insumoId) {
      consulta.andWhere('insumo.id = :insumoId', {
        insumoId: criterio.insumoId,
      });
    }
    if (criterio.proveedorId) {
      consulta.andWhere('proveedor.id = :proveedorId', {
        proveedorId: criterio.proveedorId,
      });
    }
    if (criterio.vencidos !== undefined) {
      consulta.andWhere(
        criterio.vencidos
          ? 'lote.fechaVencimiento < :hoy'
          : 'lote.fechaVencimiento >= :hoy',
        { hoy: criterio.hoy },
      );
    }
    return consulta
      .orderBy('lote.fechaVencimiento', 'ASC')
      .addOrderBy('insumo.nombre', 'ASC')
      .getMany();
  }

  /** Para cada insumo dado, si tiene lotes con saldo por vencer y si tiene vencidos. */
  async alertasDeVencimiento(
    insumoIds: string[],
    hoy: string,
    limite: string,
  ): Promise<Map<string, { porVencer: boolean; vencidos: boolean }>> {
    if (insumoIds.length === 0) return new Map();
    const filas = await this.lotes
      .createQueryBuilder('lote')
      .select('lote.insumoId', 'insumoId')
      .addSelect('BOOL_OR(lote.fechaVencimiento < :hoy)', 'vencidos')
      .addSelect('BOOL_OR(lote.fechaVencimiento >= :hoy)', 'porVencer')
      .where('lote.insumoId IN (:...insumoIds)', { insumoIds })
      .andWhere('lote.cantidadRestante > 0')
      .andWhere('lote.estado != :agotado', { agotado: EstadoLote.Agotado })
      .andWhere('lote.fechaVencimiento <= :limite', { limite })
      .setParameter('hoy', hoy)
      .groupBy('lote.insumoId')
      .getRawMany<{
        insumoId: string;
        vencidos: boolean;
        porVencer: boolean;
      }>();
    return new Map(
      filas.map((f) => [
        f.insumoId,
        { porVencer: f.porVencer, vencidos: f.vencidos },
      ]),
    );
  }

  /** Marca como vencidos los lotes vigentes cuya fecha ya pasó. Devuelve cuántos marcó. */
  /**
   * Marca como vencidos los lotes vigentes cuya fecha pasó. Devuelve cuántos marcó y, por insumo,
   * el saldo que tenían: es lo que el stock acaba de perder por el vencimiento.
   */
  async marcarVencidos(hoy: string): Promise<{
    cantidad: number;
    saldoPorInsumo: Map<string, number>;
    loteIds: string[];
  }> {
    const resultado = await this.lotes
      .createQueryBuilder()
      .update()
      .set({ estado: EstadoLote.Vencido })
      .where('estado = :vigente', { vigente: EstadoLote.Vigente })
      .andWhere('"fechaVencimiento" < :hoy', { hoy })
      .returning('"id", "insumoId", "cantidadRestante"')
      .execute();
    const filas = (resultado.raw ?? []) as {
      id: string;
      insumoId: string;
      cantidadRestante: string;
    }[];
    const saldoPorInsumo = new Map<string, number>();
    for (const fila of filas) {
      saldoPorInsumo.set(
        fila.insumoId,
        sumarCantidades([
          saldoPorInsumo.get(fila.insumoId) ?? 0,
          Number(fila.cantidadRestante),
        ]),
      );
    }
    return {
      cantidad: filas.length,
      saldoPorInsumo,
      loteIds: filas.map((f) => f.id),
    };
  }
}
