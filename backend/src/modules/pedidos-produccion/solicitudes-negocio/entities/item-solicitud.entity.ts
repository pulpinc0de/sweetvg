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
import { SolicitudPedidoOnline } from './solicitud-pedido-online.entity';

/**
 * Un producto de mesa dulce dentro de una solicitud. La cantidad son unidades (6, 12, 18…) y el
 * precio es el de una unidad (el de la docena dividido 12) con el que se calculó la solicitud.
 */
@Entity('item_solicitud')
@Unique(['solicitud', 'producto'])
@Check('"cantidad" > 0')
export class ItemSolicitud {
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

  @ManyToOne(() => SolicitudPedidoOnline, (solicitud) => solicitud.items, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  solicitud!: SolicitudPedidoOnline;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  producto!: Producto;

  @ManyToOne(() => ModalidadProducto, { nullable: false, onDelete: 'RESTRICT' })
  modalidad!: ModalidadProducto;
}
