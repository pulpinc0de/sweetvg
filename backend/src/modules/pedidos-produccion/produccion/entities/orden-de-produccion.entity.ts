import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Pedido } from '../../pedidos/entities/pedido.entity';

export const EstadoOrdenDeProduccion = {
  Pendiente: 'Pendiente',
  EnProduccion: 'EnProduccion',
  Lista: 'Lista',
} as const;
export type EstadoOrdenDeProduccion =
  (typeof EstadoOrdenDeProduccion)[keyof typeof EstadoOrdenDeProduccion];

/**
 * La orden con la que se prepara un pedido. Se genera cuando se acredita la seña. Si está en
 * riesgo no se guarda: se calcula (falta poco para el retiro y todavía no empezó).
 */
@Entity('orden_de_produccion')
@Check('"tiempoEstimadoDias" > 0')
export class OrdenDeProduccion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaCreacion!: Date;

  /** El día (`AAAA-MM-DD`) en que conviene empezar, para llegar a tiempo al retiro. */
  @Column({ type: 'date' })
  fechaInicioSugerida!: string;

  @Column({ type: 'integer' })
  tiempoEstimadoDias!: number;

  /** Días que el Administrador suma (o resta, si es negativo) al tiempo estimado. */
  @Column({ type: 'integer', default: 0 })
  ajusteManual!: number;

  @Column({
    type: 'varchar',
    length: 30,
    default: EstadoOrdenDeProduccion.Pendiente,
  })
  estado!: EstadoOrdenDeProduccion;

  @OneToOne(() => Pedido, (pedido) => pedido.ordenDeProduccion, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  pedido!: Relation<Pedido>;
}
