import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Cliente } from '../../../../clientes/entities/cliente.entity';
import { EjecucionCampana } from './ejecucion-campana.entity';

export const EstadoClienteCampana = {
  /** Recibió el correo y todavía está dentro del plazo de seguimiento. */
  Contactado: 'Contactado',
  /** Compró dentro del plazo de seguimiento. */
  Reactivado: 'Reactivado',
  /** Pasó el plazo de seguimiento sin comprar. */
  NoRespondio: 'NoRespondio',
} as const;
export type EstadoClienteCampana =
  (typeof EstadoClienteCampana)[keyof typeof EstadoClienteCampana];

export const TipoMensajeCampana = {
  /** Se registró y nunca compró: invitación a la primera compra. */
  SinCompras: 'SinCompras',
  /** Hace tiempo que no compra: invitación a volver. */
  Inactivo: 'Inactivo',
} as const;
export type TipoMensajeCampana =
  (typeof TipoMensajeCampana)[keyof typeof TipoMensajeCampana];

/** El seguimiento de un cliente en una ejecución de la campaña. */
@Entity('cliente_campana')
@Index(['ejecucion', 'cliente'], { unique: true })
export class ClienteCampana {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Cuándo salió el correo. */
  @Column({ type: 'timestamptz' })
  fechaContacto!: Date;

  /** Cuándo compró dentro del plazo; nula si no lo hizo. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaReactivacion!: Date | null;

  @Column({ type: 'varchar', length: 15 })
  estado!: EstadoClienteCampana;

  @Column({ type: 'varchar', length: 15 })
  tipoMensaje!: TipoMensajeCampana;

  @ManyToOne(() => EjecucionCampana, (ejecucion) => ejecucion.contactos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  ejecucion!: Relation<EjecucionCampana>;

  @ManyToOne(() => Cliente, { nullable: false, onDelete: 'RESTRICT' })
  cliente!: Cliente;
}
