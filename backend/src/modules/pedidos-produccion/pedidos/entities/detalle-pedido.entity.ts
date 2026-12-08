import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { ModalidadProducto } from '../../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import { Producto } from '../../../inventario-catalogo/productos/entities/producto.entity';
import { Pedido } from './pedido.entity';

/**
 * Un producto de mesa dulce dentro de un pedido: copia del ítem de la solicitud. La cantidad son
 * unidades y el precio es el de una unidad con el que se confirmó el pedido.
 */
@Entity('detalle_pedido')
@Unique(['pedido', 'producto'])
@Check('"cantidad" > 0')
export class DetallePedido {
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

  @ManyToOne(() => Pedido, (pedido) => pedido.detalles, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  pedido!: Relation<Pedido>;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  producto!: Producto;

  @ManyToOne(() => ModalidadProducto, { nullable: false, onDelete: 'RESTRICT' })
  modalidad!: ModalidadProducto;
}
