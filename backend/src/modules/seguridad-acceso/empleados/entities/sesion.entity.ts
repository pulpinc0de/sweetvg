import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from './usuario.entity';

export const EstadoSesion = {
  Activa: 'Activa',
  Cerrada: 'Cerrada',
} as const;
export type EstadoSesion = (typeof EstadoSesion)[keyof typeof EstadoSesion];

@Entity('sesion')
export class Sesion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Usuario 1 — Sesion 0..* */
  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuarioId' })
  usuario!: Usuario;

  /** Hash SHA-256 del JWT emitido. Nunca se guarda el token en claro. */
  @Column({ type: 'varchar', length: 64, unique: true })
  token!: string;

  @Column({ type: 'timestamptz' })
  fechaInicio!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  fechaCierre!: Date | null;

  @Column({ type: 'varchar', length: 20, default: EstadoSesion.Activa })
  estado!: EstadoSesion;
}
