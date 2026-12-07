import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import { registrosASaltear } from '../../../common/utils/paginacion';
import {
  columnaSinTildes,
  patronDeBusqueda,
} from '../../../common/utils/busqueda';
import { Proveedor } from './entities/proveedor.entity';

export interface CriterioProveedores {
  texto?: string;
  activo?: boolean;
  pagina: number;
  limite: number;
}

export type DatosProveedor = Pick<
  Proveedor,
  'nombre' | 'contacto' | 'email' | 'telefono' | 'observaciones'
>;

/** Acceso a los datos de los proveedores. Otros módulos lo usan para validar o elegir un proveedor. */
@Injectable()
export class ProveedoresService {
  constructor(
    @InjectRepository(Proveedor)
    private readonly proveedores: Repository<Proveedor>,
  ) {}

  crear(datos: DatosProveedor): Promise<Proveedor> {
    return this.proveedores.save(this.proveedores.create(datos));
  }

  async actualizar(id: string, datos: Partial<Proveedor>): Promise<void> {
    await this.proveedores.update(id, datos);
  }

  buscarPorId(id: string): Promise<Proveedor | null> {
    return this.proveedores.findOneBy({ id });
  }

  /** El nombre se compara sin distinguir mayúsculas: "Molino" y "molino" son el mismo. */
  buscarPorNombre(nombre: string): Promise<Proveedor | null> {
    return this.proveedores
      .createQueryBuilder('proveedor')
      .where('LOWER(proveedor.nombre) = LOWER(:nombre)', { nombre })
      .getOne();
  }

  buscarPorEmail(email: string): Promise<Proveedor | null> {
    return this.proveedores.findOneBy({ email });
  }

  async buscar(
    criterio: CriterioProveedores,
  ): Promise<{ filas: Proveedor[]; total: number }> {
    const consulta = this.proveedores.createQueryBuilder('proveedor');
    if (criterio.activo !== undefined) {
      consulta.andWhere('proveedor.activo = :activo', {
        activo: criterio.activo,
      });
    }
    if (criterio.texto) {
      consulta.andWhere(`${columnaSinTildes('proveedor.nombre')} LIKE :texto`, {
        texto: patronDeBusqueda(criterio.texto),
      });
    }
    const [filas, total] = await consulta
      .orderBy('proveedor.nombre', 'ASC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /** Lee el proveedor bloqueando su fila hasta el final de la transacción. */
  bloquear(manager: EntityManager, id: string): Promise<Proveedor | null> {
    return manager
      .getRepository(Proveedor)
      .createQueryBuilder('proveedor')
      .setLock('pessimistic_write')
      .where('proveedor.id = :id', { id })
      .getOne();
  }

  async cambiarActivo(
    id: string,
    activo: boolean,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(Proveedor).update(id, { activo });
  }
}
