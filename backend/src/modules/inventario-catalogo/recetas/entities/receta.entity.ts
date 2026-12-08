import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Producto } from '../../productos/entities/producto.entity';
import { OpcionTorta } from '../../../reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import { EscalaReceta } from './escala-receta.entity';

/**
 * Cómo se elabora un producto. Tiene una o más escalas, porque las cantidades no crecen en
 * proporción al tamaño. En una caja o un pack, guarda los insumos adicionales (por ejemplo, la caja).
 * También puede ser la receta por kilo de un sabor o un relleno de torta (una sola escala, de 1 kg).
 * Pertenece a un producto o a una opción de torta, nunca a los dos.
 */
@Entity('receta')
@Check('("productoId" IS NULL) <> ("opcionTortaId" IS NULL)')
export class Receta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcionElaboracion!: string | null;

  @OneToOne(() => Producto, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn()
  producto!: Producto | null;

  /** El sabor o el relleno de torta del que es la receta por kilo. */
  @OneToOne(() => OpcionTorta, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn()
  opcionTorta!: OpcionTorta | null;

  @OneToMany(() => EscalaReceta, (escala) => escala.receta)
  escalas!: EscalaReceta[];
}
