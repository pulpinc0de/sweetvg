import type { Proveedor } from '../proveedores/entities/proveedor.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, type EntityManager, In, Repository } from 'typeorm';
import { registrosASaltear } from '../../../common/utils/paginacion';
import {
  columnaSinTildes,
  patronDeBusqueda,
} from '../../../common/utils/busqueda';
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

  /** El insumo con su unidad y sus proveedores. */
  buscarPorId(id: string): Promise<Insumo | null> {
    return this.insumos.findOne({
      where: { id },
      relations: { unidadMedida: true, proveedores: true },
    });
  }

  /** Reemplaza la lista de proveedores del insumo. */
  async cambiarProveedores(
    id: string,
    proveedores: Proveedor[],
  ): Promise<void> {
    await this.insumos.save({ id, proveedores });
  }

  /** Los insumos dados, con su unidad. */
  listarPorIds(ids: string[]): Promise<Insumo[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.insumos.find({
      where: { id: In(ids) },
      relations: { unidadMedida: true },
    });
  }

  /** Con su unidad y sus proveedores: lo que hace falta para pedir cotización (MI-02). */
  listarConProveedor(ids: string[]): Promise<Insumo[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.insumos.find({
      where: { id: In(ids) },
      relations: { unidadMedida: true, proveedores: true },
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
      .leftJoinAndSelect('insumo.proveedores', 'proveedor');
    if (criterio.activo !== undefined) {
      consulta.andWhere('insumo.activo = :activo', { activo: criterio.activo });
    }
    if (criterio.texto) {
      consulta.andWhere(
        new Brackets((condiciones) =>
          condiciones
            .where(`${columnaSinTildes('insumo.nombre')} LIKE :texto`)
            .orWhere(`${columnaSinTildes('proveedor.nombre')} LIKE :texto`),
        ),
        { texto: patronDeBusqueda(criterio.texto) },
      );
    }
    const [filas, total] = await consulta
      .orderBy('insumo.nombre', 'ASC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /** Los insumos (activos o no) que vende este proveedor, por nombre, con todos sus proveedores. */
  async listarDeProveedor(proveedorId: string): Promise<Insumo[]> {
    const ids = await this.insumos
      .createQueryBuilder('insumo')
      .innerJoin(
        'insumo.proveedores',
        'proveedor',
        'proveedor.id = :proveedorId',
        {
          proveedorId,
        },
      )
      .select('insumo.id', 'id')
      .getRawMany<{ id: string }>();
    if (ids.length === 0) return [];
    return this.insumos.find({
      where: { id: In(ids.map((fila) => fila.id)) },
      relations: { proveedores: true },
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

  listarUnidades(): Promise<UnidadMedida[]> {
    return this.unidades.find({ order: { nombre: 'ASC' } });
  }

  buscarUnidad(id: string): Promise<UnidadMedida | null> {
    return this.unidades.findOneBy({ id });
  }
}
