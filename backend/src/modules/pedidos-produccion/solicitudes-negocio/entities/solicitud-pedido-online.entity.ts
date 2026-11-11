import {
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
import { Cliente } from '../../../clientes/entities/cliente.entity';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { PisoTorta } from '../../pedidos/entities/piso-torta.entity';
import { ItemSolicitud } from './item-solicitud.entity';

export const TipoPedido = {
  Torta: 'Torta',
  MesaDulce: 'MesaDulce',
  TortaConMesaDulce: 'TortaConMesaDulce',
} as const;
export type TipoPedido = (typeof TipoPedido)[keyof typeof TipoPedido];

export const Cubierta = {
  Crema: 'Crema',
  PastaDeAzucar: 'PastaDeAzucar',
} as const;
export type Cubierta = (typeof Cubierta)[keyof typeof Cubierta];

export const EstadoSolicitud = {
  /** Esperando la respuesta del negocio. */
  Pendiente: 'Pendiente',
  /** El negocio la aceptó: el cliente tiene un plazo para pagar la seña. */
  Confirmada: 'Confirmada',
  Rechazada: 'Rechazada',
  /** El negocio no respondió a tiempo: el cliente puede reenviarla. */
  Vencida: 'Vencida',
} as const;
export type EstadoSolicitud =
  (typeof EstadoSolicitud)[keyof typeof EstadoSolicitud];

/**
 * Lo que el cliente pide por la tienda online (torta, mesa dulce o ambas). Todavía no es un
 * pedido: el negocio la revisa y la confirma o la rechaza.
 */
@Entity('solicitud_pedido_online')
@Index('IDX_solicitud_cliente_estado', ['cliente', 'estado'])
export class SolicitudPedidoOnline {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Número correlativo para el seguimiento (1, 2, 3…). */
  @Column({ type: 'integer', unique: true })
  @Generated('increment')
  numeroSolicitud!: number;

  @Column({ type: 'timestamptz' })
  fechaSolicitud!: Date;

  @Column({ type: 'varchar', length: 30 })
  tipoPedido!: TipoPedido;

  /** Solo si el pedido incluye una torta. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  cubierta!: Cubierta | null;

  @Column({ type: 'text', nullable: true })
  tematica!: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  dedicatoria!: string | null;

  @Column({ type: 'timestamptz' })
  fechaRetiroSolicitada!: Date;

  /** Rutas de las imágenes de referencia en el almacenamiento (hasta 5). */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  imagenesReferencia!: string[];

  @Column({ type: 'varchar', length: 20, default: EstadoSolicitud.Pendiente })
  estado!: EstadoSolicitud;

  @Column({ type: 'timestamptz' })
  fechaLimiteRespuesta!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  fechaProcesamiento!: Date | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  motivoRechazo!: string | null;

  @Column({ type: 'text', nullable: true })
  mensajeRechazo!: string | null;

  @ManyToOne(() => Cliente, { nullable: false, onDelete: 'RESTRICT' })
  cliente!: Cliente;

  /** Quién la confirmó o la rechazó. */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'RESTRICT' })
  procesadaPor!: Usuario | null;

  /** Si esta solicitud es el reenvío de una vencida, cuál era. Una vencida se reenvía una sola vez. */
  @OneToOne(() => SolicitudPedidoOnline, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn()
  solicitudOriginal!: SolicitudPedidoOnline | null;

  @OneToMany(() => ItemSolicitud, (item) => item.solicitud, { cascade: true })
  items!: ItemSolicitud[];

  @OneToMany(() => PisoTorta, (piso) => piso.solicitud, { cascade: true })
  pisos!: PisoTorta[];
}
