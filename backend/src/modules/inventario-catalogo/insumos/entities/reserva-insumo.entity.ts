import {
  Check,
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Pedido } from '../../../pedidos-produccion/pedidos/entities/pedido.entity';
import { LoteInsumo } from './lote-insumo.entity';

export const EstadoReserva = {
  /** Apartada para el pedido: no se puede usar para otra cosa. */
  Activa: 'Activa',
  /** Se descontó del lote cuando el pedido entró en producción. */
  Consumida: 'Consumida',
  /** Ya no está apartada: el pedido se canceló o la reserva pasó a otro lote. */
  Liberada: 'Liberada',
} as const;
export type EstadoReserva = (typeof EstadoReserva)[keyof typeof EstadoReserva];

/**
 * Una cantidad de un lote de insumo apartada para un pedido personalizado (decisión del
 * 19/11/2026). Lo que queda disponible de un lote es su saldo menos sus reservas activas: no se
 * guarda, se calcula.
 */
@Entity('reserva_insumo')
@Check('"cantidad" > 0')
@Index(['pedido', 'estado'])
@Index(['lote', 'estado'])
export class ReservaInsumo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** En la unidad del insumo. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    transformer: transformadorNumerico,
  })
  cantidad!: number;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @Column({ type: 'varchar', length: 10 })
  estado!: EstadoReserva;

  @ManyToOne(() => Pedido, { nullable: false, onDelete: 'CASCADE' })
  pedido!: Relation<Pedido>;

  @ManyToOne(() => LoteInsumo, { nullable: false, onDelete: 'RESTRICT' })
  lote!: Relation<LoteInsumo>;
}
