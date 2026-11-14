import {
  Check,
  Column,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Cliente } from '../../../clientes/entities/cliente.entity';
import { Pago } from '../../../punto-venta/pagos/entities/pago.entity';
import {
  Cubierta,
  SolicitudPedidoOnline,
  TipoPedido,
} from '../../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { OrdenDeProduccion } from '../../produccion/entities/orden-de-produccion.entity';
import { CambioEstadoPedido } from './cambio-estado-pedido.entity';
import { DetallePedido } from './detalle-pedido.entity';
import { EstadoPedido } from './estado-pedido.entity';
import { EstimacionCostoTorta } from './estimacion-costo-torta.entity';
import { PisoTorta } from './piso-torta.entity';

export const CanalOrigenPedido = {
  Online: 'Online',
  Presencial: 'Presencial',
} as const;
export type CanalOrigenPedido =
  (typeof CanalOrigenPedido)[keyof typeof CanalOrigenPedido];

const NUMERICO_DINERO = {
  type: 'numeric',
  precision: 12,
  scale: 2,
  transformer: transformadorNumerico,
} as const;

/**
 * Un pedido personalizado (torta, mesa dulce o ambas). Un pedido online nace de una solicitud que
 * el negocio confirmó, con los datos de la solicitud sin cambios. El saldo y lo abonado no se
 * guardan: se calculan con los pagos.
 */
@Entity('pedido')
@Index('IDX_pedido_cliente_estado', ['cliente', 'estado'])
@Check('"montoTotal" > 0')
@Check('"montoSena" > 0 AND "montoSena" <= "montoTotal"')
export class Pedido {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Número correlativo que se muestra al cliente (1, 2, 3…). */
  @Column({ type: 'integer', unique: true })
  @Generated('increment')
  numeroPedido!: number;

  @Column({ type: 'timestamptz' })
  fechaPedido!: Date;

  /** El día y la hora en que el cliente retira el pedido. */
  @Column({ type: 'timestamptz' })
  fechaEntregaComprometida!: Date;

  @Column({ type: 'varchar', length: 20 })
  canalOrigen!: CanalOrigenPedido;

  @Column({ type: 'varchar', length: 30 })
  tipoPedido!: TipoPedido;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cubierta!: Cubierta | null;

  @Column({ type: 'text', nullable: true })
  tematica!: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  dedicatoria!: string | null;

  /** Indicaciones internas para quien lo prepara. */
  @Column({ type: 'text', nullable: true })
  notasProduccion!: string | null;

  /** Rutas de las imágenes de referencia en el almacenamiento (hasta 5). */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  imagenesReferencia!: string[];

  @Column(NUMERICO_DINERO)
  montoTotal!: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: transformadorNumerico,
  })
  porcentajeSena!: number;

  /**
   * Cuántas horas, desde que se acredita la seña, se puede cancelar el pedido. Es el plazo vigente
   * para su tipo cuando se creó: un cambio posterior del parámetro no lo altera.
   */
  @Column({ type: 'integer' })
  plazoCancelacionHoras!: number;

  @Column(NUMERICO_DINERO)
  montoSena!: number;

  /** Hasta cuándo puede pagar la seña; pasado ese momento el pedido se cancela. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaLimiteSena!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  fechaAcreditacionSena!: Date | null;

  /** Mensaje del negocio al cliente al confirmar (hasta 500 caracteres). */
  @Column({ type: 'varchar', length: 500, nullable: true })
  notaParaCliente!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  motivoCancelacion!: string | null;

  @ManyToOne(() => Cliente, { nullable: false, onDelete: 'RESTRICT' })
  cliente!: Cliente;

  @ManyToOne(() => EstadoPedido, { nullable: false, onDelete: 'RESTRICT' })
  estado!: EstadoPedido;

  /** La solicitud online de la que nació (los pedidos presenciales no tienen). */
  @OneToOne(() => SolicitudPedidoOnline, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn()
  solicitud!: SolicitudPedidoOnline | null;

  @OneToMany(() => DetallePedido, (detalle) => detalle.pedido, {
    cascade: true,
  })
  detalles!: DetallePedido[];

  @OneToMany(() => PisoTorta, (piso) => piso.pedido, { cascade: true })
  pisos!: PisoTorta[];

  @OneToMany(() => CambioEstadoPedido, (cambio) => cambio.pedido)
  cambios!: CambioEstadoPedido[];

  @OneToOne(() => EstimacionCostoTorta, (estimacion) => estimacion.pedido)
  estimacion!: EstimacionCostoTorta | null;

  @OneToOne(() => OrdenDeProduccion, (orden) => orden.pedido)
  ordenDeProduccion!: OrdenDeProduccion | null;

  @OneToMany(() => Pago, (pago) => pago.pedido)
  pagos!: Pago[];
}
