import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { Pedido } from './pedido.entity';

const NUMERICO_DINERO = {
  type: 'numeric',
  precision: 12,
  scale: 2,
  transformer: transformadorNumerico,
} as const;

/**
 * El desglose del precio de una torta, con los valores vigentes al tomar el pedido: precio del
 * kilo de la cubierta, monto fijo de la cubierta y horas de trabajo (por kilo y en total) con el
 * valor de la hora. Desde el 19/11/2026 lo calcula el sistema; los pedidos anteriores tienen el
 * diseño y los insumos especiales que cargó una persona (y no tienen los valores por cubierta).
 */
@Entity('estimacion_costo_torta')
@Check(
  '("costoDiseno" IS NULL OR "costoDiseno" >= 0) AND ("montoInsumosEspeciales" IS NULL OR "montoInsumosEspeciales" >= 0)',
)
@Check('"horasManoObra" >= 0')
export class EstimacionCostoTorta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Solo en los pedidos anteriores al precio automático. */
  @Column({ ...NUMERICO_DINERO, nullable: true })
  costoDiseno!: number | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  descripcionInsumosEspeciales!: string | null;

  /** Solo en los pedidos anteriores al precio automático. */
  @Column({ ...NUMERICO_DINERO, nullable: true })
  montoInsumosEspeciales!: number | null;

  /** El precio del kilo de la cubierta que se aplicó. */
  @Column({ ...NUMERICO_DINERO, nullable: true })
  precioKiloCubiertaAplicado!: number | null;

  /** El monto fijo de la cubierta que se aplicó. */
  @Column({ ...NUMERICO_DINERO, nullable: true })
  montoFijoCubiertaAplicado!: number | null;

  /** Las horas de trabajo por kilo que se aplicaron. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  horasManoObraPorKiloAplicadas!: number | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: transformadorNumerico,
  })
  horasManoObra!: number;

  /** El valor de la hora de trabajo que se aplicó (el que había configurado al estimar). */
  @Column(NUMERICO_DINERO)
  valorHoraAplicado!: number;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @OneToOne(() => Pedido, (pedido) => pedido.estimacion, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn()
  pedido!: Relation<Pedido>;

  /** Quién la cargó, en los pedidos anteriores; las automáticas no tienen usuario. */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'RESTRICT' })
  usuario!: Usuario | null;
}
