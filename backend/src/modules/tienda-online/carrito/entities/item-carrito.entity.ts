import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { ModalidadProducto } from '../../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import { Producto } from '../../../inventario-catalogo/productos/entities/producto.entity';
import { CarritoOnline } from './carrito-online.entity';

/** Una presentación de un producto dentro del carrito, con el precio que tenía al agregarla. */
@Entity('item_carrito')
@Unique(['carrito', 'modalidad'])
@Check('"cantidad" > 0')
export class ItemCarrito {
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
  precioUnitarioVigente!: number;

  @ManyToOne(() => CarritoOnline, (carrito) => carrito.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  carrito!: CarritoOnline;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  producto!: Producto;

  @ManyToOne(() => ModalidadProducto, { nullable: false, onDelete: 'RESTRICT' })
  modalidad!: ModalidadProducto;
}
