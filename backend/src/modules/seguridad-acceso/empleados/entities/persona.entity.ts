import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Datos comunes de toda persona del sistema. Cliente y Empleado la especializan. */
@Entity('persona')
export class Persona {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100 })
  nombre!: string;

  @Column({ type: 'varchar', length: 100 })
  apellido!: string;

  @Column({ type: 'varchar', length: 15, nullable: true })
  telefono!: string | null;

  /** Se guarda siempre en minúscula. Es único entre todas las personas. */
  @Column({ type: 'varchar', length: 255, nullable: true, unique: true })
  email!: string | null;
}
