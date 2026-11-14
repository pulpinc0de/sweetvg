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
