import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { Persona } from '../../seguridad-acceso/empleados/entities/persona.entity';

export const EstadoCliente = {
  Activo: 'Activo',
  Inactivo: 'Inactivo',
} as const;
export type EstadoCliente = (typeof EstadoCliente)[keyof typeof EstadoCliente];

export const CanalAlta = {
  Presencial: 'Presencial',
  Online: 'Online',
} as const;
export type CanalAlta = (typeof CanalAlta)[keyof typeof CanalAlta];

/** Cliente especializa a Persona: comparte su identificador. */
@Entity('cliente')
export class Cliente {
  @PrimaryColumn('uuid')
  id!: string;

  @OneToOne(() => Persona, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'id' })
  persona!: Persona;

  @Column({ type: 'varchar', length: 20, default: EstadoCliente.Activo })
  estado!: EstadoCliente;

  @Column({ type: 'date' })
  fechaRegistro!: string;

  @Column({ type: 'varchar', length: 20 })
  canalAlta!: CanalAlta;

  @Column({ type: 'date', nullable: true })
  fechaUltimaCompra!: string | null;

  @Column({ type: 'text', nullable: true })
  notaInterna!: string | null;
}
