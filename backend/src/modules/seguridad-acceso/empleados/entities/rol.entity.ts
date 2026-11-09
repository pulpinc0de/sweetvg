import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Nombres de los roles del sistema (se cargan con el seed). */
export const NombreRol = {
  Administrador: 'Administrador',
  Empleado: 'Empleado',
  Cliente: 'Cliente',
} as const;
export type NombreRol = (typeof NombreRol)[keyof typeof NombreRol];

@Entity('rol')
export class Rol {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  nombre!: NombreRol;

  @Column({ type: 'varchar', length: 255 })
  descripcion!: string;
}
