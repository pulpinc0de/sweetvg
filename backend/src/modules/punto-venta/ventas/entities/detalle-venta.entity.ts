import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { ModalidadProducto } from '../../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import { Producto } from '../../../inventario-catalogo/productos/entities/producto.entity';
import { Venta } from './venta.entity';

/** Una línea de la venta. Conserva el precio con el que se vendió, aunque el precio cambie después. */
@Entity('detalle_venta')
@Check('"cantidad" > 0')
export class DetalleVenta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'integer' })
  cantidad!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  precioUnitario!: number;

  @ManyToOne(() => Venta, (venta) => venta.detalles, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  venta!: Venta;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  producto!: Producto;

  @ManyToOne(() => ModalidadProducto, { nullable: false, onDelete: 'RESTRICT' })
  modalidad!: ModalidadProducto;
}
