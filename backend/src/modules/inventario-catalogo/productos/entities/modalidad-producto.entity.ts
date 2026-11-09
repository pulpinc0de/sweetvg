import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Producto } from './producto.entity';

/**
 * Presentación en la que se vende un producto (por ejemplo, "Entera" o "Porción").
 * Cada una equivale a una cantidad de la unidad base del producto.
 */
@Entity('modalidad_producto')
@Unique(['producto', 'nombre'])
@Check('"unidadesBase" > 0')
@Check('"precioVenta" > 0')
export class ModalidadProducto {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  nombre!: string;

  @Column({ type: 'integer' })
  unidadesBase!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  precioVenta!: number;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @ManyToOne(() => Producto, (producto) => producto.modalidades, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  producto!: Producto;
}
