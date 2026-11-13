import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { Producto } from '../../productos/entities/producto.entity';

/**
 * Productos terminados que se perdieron sin venderse (se echaron a perder, se rompieron, se
 * cayeron). Descuenta el stock de la vidriera y deja quién, cuándo y por qué.
 */
@Entity('merma_vidriera')
@Check('"cantidad" > 0')
export class MermaVidriera {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  /** En la unidad base del producto (por ejemplo, porciones). */
  @Column({ type: 'integer' })
  cantidad!: number;

  @Column({ type: 'varchar', length: 200 })
  motivo!: string;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  producto!: Producto;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'RESTRICT' })
  usuario!: Usuario;
}
