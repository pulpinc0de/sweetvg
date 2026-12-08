import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { Persona } from './persona.entity';

export const EstadoEmpleado = {
  Activo: 'Activo',
  Inactivo: 'Inactivo',
} as const;
export type EstadoEmpleado =
  (typeof EstadoEmpleado)[keyof typeof EstadoEmpleado];

/** Empleado especializa a Persona: comparte su identificador. */
@Entity('empleado')
export class Empleado {
  @PrimaryColumn('uuid')
  id!: string;

  @OneToOne(() => Persona, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'id' })
  persona!: Persona;

  @Column({ type: 'varchar', length: 20, default: EstadoEmpleado.Activo })
  estado!: EstadoEmpleado;

  @Column({ type: 'date' })
  fechaAlta!: string;

  @Column({ type: 'date', nullable: true })
  fechaBaja!: string | null;

  /** Verdadero hasta que cambie la contraseña provisoria. */
  @Column({ type: 'boolean', default: true })
  primerLogin!: boolean;
}
