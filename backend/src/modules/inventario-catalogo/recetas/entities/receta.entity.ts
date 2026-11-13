import {
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Producto } from '../../productos/entities/producto.entity';
import { EscalaReceta } from './escala-receta.entity';

/**
 * Cómo se elabora un producto. Tiene una o más escalas, porque las cantidades no crecen en
 * proporción al tamaño. En una caja o un pack, guarda los insumos adicionales (por ejemplo, la caja).
 */
@Entity('receta')
export class Receta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcionElaboracion!: string | null;

  @OneToOne(() => Producto, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  producto!: Producto;

  @OneToMany(() => EscalaReceta, (escala) => escala.receta)
  escalas!: EscalaReceta[];
}
