import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Producto } from './producto.entity';

/** Un producto que integra una caja o un pack, con la cantidad (en su unidad base) que lleva. */
@Entity('componente_producto')
@Unique(['producto', 'componente'])
@Check('"cantidad" > 0')
@Check('"productoId" <> "componenteId"')
export class ComponenteProducto {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'integer' })
  cantidad!: number;

  /** La caja o el pack que se está componiendo. */
  @ManyToOne(() => Producto, (producto) => producto.componentes, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  producto!: Producto;

  /** El producto que va dentro. */
  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  componente!: Producto;
}
