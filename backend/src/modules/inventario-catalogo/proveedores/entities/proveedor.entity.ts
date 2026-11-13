import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Empresa que le vende insumos al negocio. Recibe las solicitudes de cotización (MI-02). */
@Entity('proveedor')
export class Proveedor {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Nombre o razón social. */
  @Column({ type: 'varchar', length: 150, unique: true })
  nombre!: string;

  /** Persona con la que se habla en la empresa. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  contacto!: string | null;

  /** Correo al que se envían las solicitudes de cotización. Se guarda en minúscula. */
  @Column({ type: 'varchar', length: 254, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 30 })
  telefono!: string;

  /** Comentarios comerciales o la dirección del depósito. */
  @Column({ type: 'text', nullable: true })
  observaciones!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;
}
