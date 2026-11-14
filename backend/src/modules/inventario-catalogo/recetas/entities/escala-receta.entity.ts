import {
  Check,
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { DetalleReceta } from './detalle-receta.entity';
import { Receta } from './receta.entity';

/** Una tanda de la receta: cuántas unidades base rinde, cuánto tarda y qué insumos lleva. */
@Entity('escala_receta')
@Unique(['receta', 'unidadesRinde'])
// Una sola escala de referencia (la que se usa para el costo) por receta.
@Index(['receta'], { unique: true, where: '"esReferencia" = true' })
@Check('"unidadesRinde" > 0')
@Check('"tiempoElaboracionHoras" >= 0')
export class EscalaReceta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'integer' })
  unidadesRinde!: number;

  /** Cero solo en cajas y packs, que no se elaboran. */
  @Column({
    type: 'numeric',
    precision: 6,
    scale: 2,
    transformer: transformadorNumerico,
  })
  tiempoElaboracionHoras!: number;

  @Column({ type: 'boolean', default: false })
  esReferencia!: boolean;

  @ManyToOne(() => Receta, (receta) => receta.escalas, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  receta!: Receta;

  @OneToMany(() => DetalleReceta, (detalle) => detalle.escala)
  detalles!: DetalleReceta[];
}
