import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Producto } from '../../productos/entities/producto.entity';

/**
 * Existencias de un producto elaborado en la vidriera, en su unidad base.
 * El estado (Disponible o Agotado) no se guarda: se calcula a partir de la cantidad.
 */
@Entity('stock_vidriera')
@Check('"cantidadDisponible" >= 0')
export class StockVidriera {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'integer', default: 0 })
  cantidadDisponible!: number;

  @Column({ type: 'timestamptz' })
  fechaUltimaActualizacion!: Date;

  @Column({ type: 'uuid' })
  productoId!: string;

  @OneToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'productoId' })
  producto!: Producto;
}
