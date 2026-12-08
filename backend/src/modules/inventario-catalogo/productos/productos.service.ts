import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, type EntityManager, In, Repository } from 'typeorm';
import { registrosASaltear } from '../../../common/utils/paginacion';
import {
  columnaSinTildes,
  patronDeBusqueda,
} from '../../../common/utils/busqueda';
import { CategoriaProducto } from './entities/categoria-producto.entity';
import { ComponenteProducto } from './entities/componente-producto.entity';
import { ModalidadProducto } from './entities/modalidad-producto.entity';
import { Producto } from './entities/producto.entity';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productos: Repository<Producto>,
    @InjectRepository(ModalidadProducto)
    private readonly modalidades: Repository<ModalidadProducto>,
    @InjectRepository(CategoriaProducto)
    private readonly categorias: Repository<CategoriaProducto>,
  ) {}

  /**
   * Productos activos que se venden en la vidriera, con su categoría, sus presentaciones activas
   * (de la más chica a la más grande) y, si son cajas o packs, lo que los compone.
   * Un producto sin ninguna presentación activa no se puede vender, así que no se incluye.
   */
  listarActivosDeVidriera(): Promise<Producto[]> {
    return this.productos
      .createQueryBuilder('producto')
      .innerJoinAndSelect('producto.categoria', 'categoria')
      .innerJoinAndSelect(
        'producto.modalidades',
        'modalidad',
        'modalidad.activo = true',
      )
      .leftJoinAndSelect('producto.componentes', 'componente')
      .leftJoinAndSelect('componente.componente', 'productoComponente')
      .where('producto.activo = true')
      .andWhere('producto.vendeEnVidriera = true')
      .orderBy('categoria.nombre', 'ASC')
      .addOrderBy('producto.nombre', 'ASC')
      .addOrderBy('modalidad.unidadesBase', 'ASC')
      .getMany();
  }

  /**
   * Presentación que hoy se puede vender en la vidriera: activa, de un producto activo que se
   * vende ahí. Viene con su producto y, si es caja o pack, con sus componentes.
   */
  buscarPresentacionVendible(
    modalidadId: string,
  ): Promise<ModalidadProducto | null> {
    return this.modalidades.findOne({
      where: {
        id: modalidadId,
        activo: true,
        producto: { activo: true, vendeEnVidriera: true },
      },
      relations: { producto: { componentes: { componente: true } } },
    });
  }

  /**
   * Las presentaciones dadas que hoy se pueden vender en la vidriera (las que no, no figuran),
   * con su producto, la categoría y, si es caja o pack, sus componentes.
   */
  buscarPresentacionesVendibles(
    modalidadIds: string[],
  ): Promise<ModalidadProducto[]> {
    if (modalidadIds.length === 0) return Promise.resolve([]);
    return this.modalidades.find({
      where: {
        id: In(modalidadIds),
        activo: true,
        producto: { activo: true, vendeEnVidriera: true },
      },
      relations: {
        producto: { categoria: true, componentes: { componente: true } },
      },
    });
  }

  /**
   * Los productos activos que se ofrecen como mesa dulce, con su presentación activa por
   * docena (en mesa dulce se pide por docena y se puede pedir de a media).
   */
  listarDeMesaDulce(): Promise<Producto[]> {
    return this.productos
      .createQueryBuilder('producto')
      .innerJoinAndSelect(
        'producto.modalidades',
        'modalidad',
        'modalidad.activo = true AND modalidad.nombre = :docena',
        { docena: 'Docena' },
      )
      .where('producto.activo = true')
      .andWhere('producto.vendeEnMesaDulce = true')
      .orderBy('producto.nombre', 'ASC')
      .getMany();
  }

  /** La presentación activa de un producto activo, buscada por sus nombres (por ejemplo, la cubierta por kilo). */
  buscarPresentacionPorNombre(
    nombreProducto: string,
    nombrePresentacion: string,
  ): Promise<ModalidadProducto | null> {
    return this.modalidades.findOne({
      where: {
        nombre: nombrePresentacion,
        activo: true,
        producto: { nombre: nombreProducto, activo: true },
      },
      relations: { producto: true },
    });
  }

  /** Los productos pedidos, con sus componentes cargados (para calcular sus existencias). */
  listarConComponentes(ids: string[]): Promise<Producto[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.productos.find({
      where: { id: In(ids) },
      relations: { componentes: { componente: true } },
    });
  }

  // ---------- Gestión del catálogo ----------

  listarPorIds(ids: string[]): Promise<Producto[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.productos.find({ where: { id: In(ids) } });
  }

  /** El nombre se compara sin distinguir mayúsculas. */
  buscarPorNombre(nombre: string): Promise<Producto | null> {
    return this.productos
      .createQueryBuilder('producto')
      .where('LOWER(producto.nombre) = LOWER(:nombre)', { nombre })
      .getOne();
  }

  /** El producto con su categoría, todas sus presentaciones y sus componentes. */
  cargarCompleto(id: string): Promise<Producto | null> {
    return this.productos.findOne({
      where: { id },
      relations: {
        categoria: true,
        modalidades: true,
        componentes: { componente: true },
      },
      order: { modalidades: { unidadesBase: 'ASC' } },
    });
  }

  /**
   * Productos del catálogo que se venden en vidriera o como mesa dulce (las cubiertas de las
   * tortas personalizadas no se gestionan acá), con su categoría y sus presentaciones activas.
   */
  async buscarParaGestion(criterio: {
    texto?: string;
    categoriaId?: string;
    activo?: boolean;
    pagina: number;
    limite: number;
  }): Promise<{ filas: Producto[]; total: number }> {
    const consulta = this.productos
      .createQueryBuilder('producto')
      .innerJoinAndSelect('producto.categoria', 'categoria')
      .leftJoinAndSelect(
        'producto.modalidades',
        'modalidad',
        'modalidad.activo = true',
      )
      .where(
        new Brackets((c) =>
          c
            .where('producto.vendeEnVidriera = true')
            .orWhere('producto.vendeEnMesaDulce = true'),
        ),
      );
    if (criterio.texto) {
      consulta.andWhere(`${columnaSinTildes('producto.nombre')} LIKE :texto`, {
        texto: patronDeBusqueda(criterio.texto),
      });
    }
    if (criterio.categoriaId) {
      consulta.andWhere('categoria.id = :categoriaId', {
        categoriaId: criterio.categoriaId,
      });
    }
    if (criterio.activo !== undefined) {
      consulta.andWhere('producto.activo = :activo', {
        activo: criterio.activo,
      });
    }
    const [filas, total] = await consulta
      .orderBy('producto.nombre', 'ASC')
      .addOrderBy('modalidad.unidadesBase', 'ASC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /**
   * Para el histórico de precios: los productos cuyo nombre coincide, de todo el catálogo (también
   * las cubiertas y los desactivados), con todas sus presentaciones (también las desactivadas).
   */
  buscarConPresentaciones(texto: string, limite: number): Promise<Producto[]> {
    return this.productos
      .createQueryBuilder('producto')
      .leftJoinAndSelect('producto.modalidades', 'modalidad')
      .where(`${columnaSinTildes('producto.nombre')} LIKE :texto`, {
        texto: patronDeBusqueda(texto),
      })
      .orderBy('producto.nombre', 'ASC')
      .addOrderBy('modalidad.nombre', 'ASC')
      .take(limite)
      .getMany();
  }

  /** Una presentación con su producto (activa o no). */
  buscarPresentacion(id: string): Promise<ModalidadProducto | null> {
    return this.modalidades.findOne({
      where: { id },
      relations: { producto: true },
    });
  }

  listarCategorias(): Promise<CategoriaProducto[]> {
    return this.categorias.find({ order: { nombre: 'ASC' } });
  }

  buscarCategoria(id: string): Promise<CategoriaProducto | null> {
    return this.categorias.findOneBy({ id });
  }

  /** Productos activos elaborados, para armar cajas y packs. */
  listarElaboradosActivos(): Promise<Producto[]> {
    return this.productos.find({
      where: { activo: true, tipoProducto: 'Elaborado' },
      order: { nombre: 'ASC' },
    });
  }

  /** Las cajas y los packs activos que llevan alguno de los productos dados. */
  async compuestosQueIncluyen(productoIds: string[]): Promise<string[]> {
    if (productoIds.length === 0) return [];
    const filas = await this.productos
      .createQueryBuilder('producto')
      .innerJoin('producto.componentes', 'componente')
      .where('componente.componenteId IN (:...productoIds)', { productoIds })
      .andWhere('producto.activo = true')
      .select('DISTINCT producto.id', 'id')
      .getRawMany<{ id: string }>();
    return filas.map((f) => f.id);
  }

  guardarProducto(
    manager: EntityManager,
    datos: Partial<Producto>,
  ): Promise<Producto> {
    const repositorio = manager.getRepository(Producto);
    return repositorio.save(repositorio.create(datos));
  }

  guardarPresentacion(
    manager: EntityManager,
    datos: Partial<ModalidadProducto>,
  ): Promise<ModalidadProducto> {
    const repositorio = manager.getRepository(ModalidadProducto);
    return repositorio.save(repositorio.create(datos));
  }

  /** Reemplaza los componentes de una caja o un pack. */
  async reemplazarComponentes(
    manager: EntityManager,
    productoId: string,
    componentes: { productoId: string; cantidad: number }[],
  ): Promise<void> {
    const repositorio = manager.getRepository(ComponenteProducto);
    await repositorio.delete({ producto: { id: productoId } });
    if (componentes.length === 0) return;
    await repositorio.save(
      componentes.map((c) =>
        repositorio.create({
          producto: { id: productoId },
          componente: { id: c.productoId },
          cantidad: c.cantidad,
        }),
      ),
    );
  }

  /** Lee el producto bloqueando su fila hasta el final de la transacción. */
  bloquear(manager: EntityManager, id: string): Promise<Producto | null> {
    return manager
      .getRepository(Producto)
      .createQueryBuilder('producto')
      .setLock('pessimistic_write')
      .where('producto.id = :id', { id })
      .getOne();
  }
}
