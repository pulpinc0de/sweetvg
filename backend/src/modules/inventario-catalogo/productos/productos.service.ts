import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ModalidadProducto } from './entities/modalidad-producto.entity';
import { Producto } from './entities/producto.entity';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productos: Repository<Producto>,
    @InjectRepository(ModalidadProducto)
    private readonly modalidades: Repository<ModalidadProducto>,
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
      relations: { producto: { componentes: { componente: true } } },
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
}
