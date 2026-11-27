import {
  Check,
  Column,
  Entity,
  Generated,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Cliente } from '../../../clientes/entities/cliente.entity';
import { Empleado } from '../../../seguridad-acceso/empleados/entities/empleado.entity';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { CarritoOnline } from '../../../tienda-online/carrito/entities/carrito-online.entity';
import { Pago } from '../../pagos/entities/pago.entity';
import { DetalleVenta } from './detalle-venta.entity';

export const CanalOrigenVenta = {
  Online: 'Online',
  Presencial: 'Presencial',
} as const;
export type CanalOrigenVenta =
  (typeof CanalOrigenVenta)[keyof typeof CanalOrigenVenta];

export const EstadoVenta = {
  /** Compra online que espera la confirmación del pago. */
  PendienteDePago: 'PendienteDePago',
  /** Compra online pagada, a la espera de que el cliente la retire. */
  PagadoPendienteDeRetiro: 'PagadoPendienteDeRetiro',
  /** Compra online que el cliente ya retiró en el local. Es la que figura en su historial. */
  Retirada: 'Retirada',
  /** Venta de mostrador registrada. */
  Activa: 'Activa',
  Anulada: 'Anulada',
} as const;
export type EstadoVenta = (typeof EstadoVenta)[keyof typeof EstadoVenta];

@Entity('venta')
@Check('"montoTotal" > 0')
@Check('"porcentajeDescuento" > 0 AND "porcentajeDescuento" < 100')
// El descuento se registra completo (porcentaje, quién lo autorizó y por qué) o no se registra.
@Check(
  '("porcentajeDescuento" IS NULL) = ("operadorDescuentoId" IS NULL) AND ("porcentajeDescuento" IS NULL) = ("motivoDescuento" IS NULL)',
)
@Check('"montoDescuentoCupon" > 0')
// El cupón de la campaña no se suma al descuento del mostrador.
@Check('"montoDescuentoCupon" IS NULL OR "porcentajeDescuento" IS NULL')
export class Venta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Número correlativo que se muestra al cliente (1, 2, 3…). */
  @Column({ type: 'integer', unique: true })
  @Generated('increment')
  numeroVenta!: number;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  montoTotal!: number;

  @Column({ type: 'varchar', length: 20 })
  canalOrigen!: CanalOrigenVenta;

  @Column({ type: 'varchar', length: 30 })
  estado!: EstadoVenta;

  /** Cuándo pasa el cliente a retirar la compra online (lo que eligió al comprar). */
  @Column({ type: 'timestamptz', nullable: true })
  fechaHoraRetiro!: Date | null;

  /**
   * Cuándo la retiró de verdad: lo completa el sistema al marcarla como retirada. Null mientras no
   * se retiró, en las ventas del mostrador y en las retiradas antes de que existiera este dato.
   */
  @Column({ type: 'timestamptz', nullable: true })
  fechaHoraRetiroEfectivo!: Date | null;

  /** Descuento sobre el total de una venta del mostrador. `montoTotal` ya lo tiene descontado. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  porcentajeDescuento!: number | null;

  /** Quien autorizó el descuento. */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'RESTRICT' })
  operadorDescuento!: Usuario | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  motivoDescuento!: string | null;

  /**
   * Lo que se descontó con el cupón de la campaña de reactivación (`montoTotal` ya lo tiene
   * descontado). Se guarda porque depende del costo de cada producto ese día, que después cambia.
   */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  montoDescuentoCupon!: number | null;

  /** Sin cliente es una venta a "Consumidor final". */
  @ManyToOne(() => Cliente, { nullable: true, onDelete: 'RESTRICT' })
  cliente!: Cliente | null;

  /** Quien registró la venta en el mostrador. Una compra online no tiene empleado. */
  @ManyToOne(() => Empleado, { nullable: true, onDelete: 'RESTRICT' })
  empleado!: Empleado | null;

  /** El carrito del que salió la compra online. */
  @OneToOne(() => CarritoOnline, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'carritoId' })
  carrito!: CarritoOnline | null;

  @OneToMany(() => DetalleVenta, (detalle) => detalle.venta)
  detalles!: DetalleVenta[];

  @OneToOne(() => Pago, (pago) => pago.venta)
  pago!: Pago | null;
}
