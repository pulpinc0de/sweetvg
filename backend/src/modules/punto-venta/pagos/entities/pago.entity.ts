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
import { Pedido } from '../../../pedidos-produccion/pedidos/entities/pedido.entity';
import { CierreCaja } from '../../cierre-caja/entities/cierre-caja.entity';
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

/** Un pago pertenece a una venta o a un pedido (la seña o el saldo), nunca a ambos ni a ninguno. */
@Entity('pago')
@Check('"monto" > 0')
@Check('("ventaId" IS NULL) <> ("pedidoId" IS NULL)')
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

  /** El pedido del que este pago es la seña o el saldo. */
  @ManyToOne(() => Pedido, (pedido) => pedido.pagos, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  pedido!: Pedido | null;

  /** El cierre de caja que lo consolidó. Mientras no haya cierre, queda pendiente para el próximo. */
  @ManyToOne(() => CierreCaja, { nullable: true, onDelete: 'RESTRICT' })
  cierreCaja!: CierreCaja | null;
}
