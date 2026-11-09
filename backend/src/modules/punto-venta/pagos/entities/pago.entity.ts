import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Venta } from '../../ventas/entities/venta.entity';
import { MedioPago } from './medio-pago.entity';

export const TipoPago = {
  /** El 100% de una compra. */
  Total: 'Total',
  Sena: 'Sena',
  Saldo: 'Saldo',
} as const;
export type TipoPago = (typeof TipoPago)[keyof typeof TipoPago];

export const EstadoPago = {
  /** Se mandó el cobro a la billetera virtual y se espera su confirmación. */
  PendienteConfirmacion: 'PendienteConfirmacion',
  Completado: 'Completado',
  Rechazado: 'Rechazado',
} as const;
export type EstadoPago = (typeof EstadoPago)[keyof typeof EstadoPago];

/**
 * Un pago pertenece a una venta o (más adelante) a un pedido, nunca a ambos. Por ahora solo
 * está la venta; la relación con el pedido y la regla de exclusión llegan con los pedidos.
 */
@Entity('pago')
@Check('"monto" > 0')
export class Pago {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  monto!: number;

  /** Cuándo se registró; en un pago online, cuándo se confirmó. */
  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @Column({ type: 'varchar', length: 20 })
  tipo!: TipoPago;

  @Column({ type: 'varchar', length: 30 })
  estado!: EstadoPago;

  @Column({ type: 'varchar', length: 255, nullable: true })
  comprobante!: string | null;

  /** Identificador del pago en la billetera virtual (para pagos online). */
  @Column({ type: 'varchar', length: 100, nullable: true, unique: true })
  idOperacionExterno!: string | null;

  /** Lo que entregó el cliente en efectivo, para calcular el vuelto. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  montoRecibido!: number | null;

  @ManyToOne(() => MedioPago, { nullable: false, onDelete: 'RESTRICT' })
  medioPago!: MedioPago;

  @OneToOne(() => Venta, (venta) => venta.pago, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'ventaId' })
  venta!: Venta | null;
}
