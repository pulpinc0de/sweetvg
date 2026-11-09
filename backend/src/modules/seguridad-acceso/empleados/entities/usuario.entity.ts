import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Persona } from './persona.entity';
import { Rol } from './rol.entity';

export const OrigenAuth = {
  Credenciales: 'Credenciales',
  Google: 'Google',
} as const;
export type OrigenAuth = (typeof OrigenAuth)[keyof typeof OrigenAuth];

@Entity('usuario')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Persona 1 — Usuario 0..1 */
  @OneToOne(() => Persona, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'personaId' })
  persona!: Persona;

  /** Usuario 0..* — Rol 1 */
  @ManyToOne(() => Rol, { nullable: false, eager: true })
  @JoinColumn({ name: 'rolId' })
  rol!: Rol;

  /** Hash bcrypt. Es nulo si la cuenta solo ingresa con Google. Nunca sale en una respuesta. */
  @Column({ type: 'varchar', length: 100, nullable: true, select: false })
  contrasena!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  ultimoAcceso!: Date | null;

  @Column({ type: 'int', default: 0 })
  intentosFallidos!: number;

  @Column({ type: 'timestamptz', nullable: true })
  bloqueadoHasta!: Date | null;

  @Column({ type: 'varchar', length: 20, default: OrigenAuth.Credenciales })
  origenAuth!: OrigenAuth;

  /** Hash SHA-256 del token de recuperación o de verificación de correo (un solo uso). */
  @Column({ type: 'varchar', length: 64, nullable: true, select: false })
  tokenRecuperacion!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  fechaExpiracionToken!: Date | null;
}
