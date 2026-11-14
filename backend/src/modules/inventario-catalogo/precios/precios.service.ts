import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, In, IsNull, Repository } from 'typeorm';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import type { Insumo } from '../insumos/entities/insumo.entity';
import type { ModalidadProducto } from '../productos/entities/modalidad-producto.entity';
import {
  HistorialPrecioInsumo,
  type OrigenPrecioInsumo,
} from './entities/historial-precio-insumo.entity';
import {
  HistorialPrecioProducto,
  type MotivoPrecioProducto,
} from './entities/historial-precio-producto.entity';

/** El costo y el precio vigentes de una presentación, según su historial. */
export interface PrecioVigente {
  costoTotal: number | null;
  precioVenta: number;
}

/** Un tramo del historial: el costo que tuvo una presentación entre dos momentos. */
export interface PeriodoDeCosto {
  costoTotal: number | null;
  fechaDesde: Date;
  /** Nula si es el costo vigente. */
  fechaHasta: Date | null;
}

/**
 * El historial de precios de insumos y de presentaciones de productos. Los registros no se
 * modifican ni se borran: un cambio cierra el vigente (le pone fecha de fin) y abre uno nuevo.
 */
@Injectable()
export class PreciosService {
  constructor(
    @InjectRepository(HistorialPrecioProducto)
    private readonly historialProductos: Repository<HistorialPrecioProducto>,
  ) {}

  async cambiarPrecioInsumo(
    manager: EntityManager,
    datos: {
      insumo: Insumo;
      precioUnitario: number;
      origen: OrigenPrecioInsumo;
      usuario: Usuario | null;
    },
    momento: Date,
  ): Promise<void> {
    const repositorio = manager.getRepository(HistorialPrecioInsumo);
    await repositorio.update(
      { insumo: { id: datos.insumo.id }, fechaHasta: IsNull() },
      { fechaHasta: momento },
    );
    await repositorio.save(
      repositorio.create({ ...datos, fechaDesde: momento, fechaHasta: null }),
    );
  }

  /** El costo y el precio vigentes de cada presentación dada que tenga historial. */
  async vigentesDePresentaciones(
    modalidadIds: string[],
  ): Promise<Map<string, PrecioVigente>> {
    if (modalidadIds.length === 0) return new Map();
    const filas = await this.historialProductos.find({
      where: { modalidad: { id: In(modalidadIds) }, fechaHasta: IsNull() },
      relations: { modalidad: true },
    });
    return new Map(
      filas.map((f) => [
        f.modalidad.id,
        { costoTotal: f.costoTotal, precioVenta: f.precioVenta },
      ]),
    );
  }

  /**
   * Para el reporte de rentabilidad: todo el historial de costo de las presentaciones dadas, de la
   * más vieja a la más nueva, para saber qué costo tenía cada una en la fecha de una venta.
   */
  async historialDePresentaciones(
    modalidadIds: string[],
  ): Promise<Map<string, PeriodoDeCosto[]>> {
    const historial = new Map<string, PeriodoDeCosto[]>();
    if (modalidadIds.length === 0) return historial;
    const filas = await this.historialProductos.find({
      where: { modalidad: { id: In(modalidadIds) } },
      relations: { modalidad: true },
      order: { fechaDesde: 'ASC' },
    });
    for (const fila of filas) {
      const periodos = historial.get(fila.modalidad.id) ?? [];
      periodos.push({
        costoTotal: fila.costoTotal,
        fechaDesde: fila.fechaDesde,
        fechaHasta: fila.fechaHasta,
      });
      historial.set(fila.modalidad.id, periodos);
    }
    return historial;
  }

  /** Para el histórico: todos los precios de un insumo, del más viejo al más nuevo, con su usuario. */
  historialDeInsumo(insumoId: string): Promise<HistorialPrecioInsumo[]> {
    return this.historialProductos.manager
      .getRepository(HistorialPrecioInsumo)
      .find({
        where: { insumo: { id: insumoId } },
        relations: { usuario: true },
        order: { fechaDesde: 'ASC' },
      });
  }

  /** Para el histórico: todos los costos y precios de una presentación, del más viejo al más nuevo. */
  historialDePresentacion(
    modalidadId: string,
  ): Promise<HistorialPrecioProducto[]> {
    return this.historialProductos.find({
      where: { modalidad: { id: modalidadId } },
      relations: { usuario: true },
      order: { fechaDesde: 'ASC' },
    });
  }

  /** Cierra el registro vigente de la presentación (si hay) y abre uno con el costo y el precio nuevos. */
  async registrarPresentacion(
    manager: EntityManager,
    datos: {
      modalidad: ModalidadProducto;
      costoTotal: number | null;
      precioVenta: number;
      motivo: MotivoPrecioProducto;
      usuarioId: string | null;
    },
    momento: Date,
  ): Promise<void> {
    const repositorio = manager.getRepository(HistorialPrecioProducto);
    await repositorio.update(
      { modalidad: { id: datos.modalidad.id }, fechaHasta: IsNull() },
      { fechaHasta: momento },
    );
    await repositorio.save(
      repositorio.create({
        modalidad: { id: datos.modalidad.id },
        costoTotal: datos.costoTotal,
        precioVenta: datos.precioVenta,
        motivo: datos.motivo,
        usuario: datos.usuarioId ? ({ id: datos.usuarioId } as Usuario) : null,
        fechaDesde: momento,
        fechaHasta: null,
      }),
    );
  }
}
