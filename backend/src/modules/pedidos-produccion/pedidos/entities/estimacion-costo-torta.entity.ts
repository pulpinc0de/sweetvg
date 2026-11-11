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
 * Lo que el negocio suma al precio base de una torta al confirmar la solicitud: el diseño, los
 * insumos especiales y las horas de trabajo (con el valor de la hora vigente en ese momento).
 */
@Entity('estimacion_costo_torta')
@Check('"costoDiseno" >= 0 AND "montoInsumosEspeciales" >= 0')
@Check('"horasManoObra" > 0')
export class EstimacionCostoTorta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ ...NUMERICO_DINERO, default: 0 })
  costoDiseno!: number;

  @Column({ type: 'varchar', length: 300, nullable: true })
  descripcionInsumosEspeciales!: string | null;

  @Column({ ...NUMERICO_DINERO, default: 0 })
  montoInsumosEspeciales!: number;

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

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'RESTRICT' })
  usuario!: Usuario;
}
