import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, type EntityManager, In, Repository } from 'typeorm';
import {
  escaparBusqueda,
  registrosASaltear,
} from '../../../common/utils/paginacion';
import { Insumo } from './entities/insumo.entity';
import { UnidadMedida } from './entities/unidad-medida.entity';

export interface CriterioInsumos {
  texto?: string;
  activo?: boolean;
  pagina: number;
  limite: number;
}

/** Acceso a los datos de los insumos y de las unidades de medida. */
@Injectable()
export class InsumosService {
  constructor(
    @InjectRepository(Insumo)
    private readonly insumos: Repository<Insumo>,
    @InjectRepository(UnidadMedida)
    private readonly unidades: Repository<UnidadMedida>,
  ) {}

  crear(datos: Partial<Insumo>): Promise<Insumo> {
    return this.insumos.save(this.insumos.create(datos));
  }

  async actualizar(id: string, datos: Partial<Insumo>): Promise<void> {
    await this.insumos.update(id, datos);
  }

  /** El insumo con su unidad y su proveedor principal. */
  buscarPorId(id: string): Promise<Insumo | null> {
    return this.insumos.findOne({
      where: { id },
      relations: { unidadMedida: true, proveedorPrincipal: true },
    });
  }

  /** Los insumos dados, con su unidad. */
  listarPorIds(ids: string[]): Promise<Insumo[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.insumos.find({
      where: { id: In(ids) },
      relations: { unidadMedida: true },
    });
  }

  /** Con su unidad y su proveedor principal: lo que hace falta para pedir cotización (MI-02). */
  listarConProveedor(ids: string[]): Promise<Insumo[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.insumos.find({
      where: { id: In(ids) },
      relations: { unidadMedida: true, proveedorPrincipal: true },
      order: { nombre: 'ASC' },
    });
  }

  /** El nombre se compara sin distinguir mayúsculas: "Harina" y "harina" son el mismo. */
  buscarPorNombre(nombre: string): Promise<Insumo | null> {
    return this.insumos
      .createQueryBuilder('insumo')
      .where('LOWER(insumo.nombre) = LOWER(:nombre)', { nombre })
      .getOne();
  }

  async buscar(
    criterio: CriterioInsumos,
  ): Promise<{ filas: Insumo[]; total: number }> {
    const consulta = this.insumos
      .createQueryBuilder('insumo')
      .innerJoinAndSelect('insumo.unidadMedida', 'unidad')
      .leftJoinAndSelect('insumo.proveedorPrincipal', 'proveedor');
    if (criterio.activo !== undefined) {
      consulta.andWhere('insumo.activo = :activo', { activo: criterio.activo });
    }
    if (criterio.texto) {
      consulta.andWhere(
        new Brackets((condiciones) =>
          condiciones
            .where('insumo.nombre ILIKE :texto')
            .orWhere('proveedor.nombre ILIKE :texto'),
        ),
        { texto: `%${escaparBusqueda(criterio.texto)}%` },
      );
    }
    const [filas, total] = await consulta
      .orderBy('insumo.nombre', 'ASC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /** Los insumos (activos o no) que tienen a este proveedor como principal, por nombre. */
  listarDeProveedorPrincipal(proveedorId: string): Promise<Insumo[]> {
    return this.insumos.find({
      where: { proveedorPrincipal: { id: proveedorId } },
      order: { nombre: 'ASC' },
    });
  }

  /** Lee el insumo bloqueando su fila hasta el final de la transacción. */
  bloquear(manager: EntityManager, id: string): Promise<Insumo | null> {
    return manager
      .getRepository(Insumo)
      .createQueryBuilder('insumo')
      .setLock('pessimistic_write')
      .where('insumo.id = :id', { id })
      .getOne();
  }

  async cambiarActivo(
    id: string,
    activo: boolean,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(Insumo).update(id, { activo });
  }

  async quitarProveedorPrincipal(
    id: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager
      .getRepository(Insumo)
      .update(id, { proveedorPrincipal: null });
  }

  listarUnidades(): Promise<UnidadMedida[]> {
    return this.unidades.find({ order: { nombre: 'ASC' } });
  }

  buscarUnidad(id: string): Promise<UnidadMedida | null> {
    return this.unidades.findOneBy({ id });
  }
}
