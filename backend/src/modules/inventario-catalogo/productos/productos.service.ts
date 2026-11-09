import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Producto } from './entities/producto.entity';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto)
    private readonly productos: Repository<Producto>,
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
}
