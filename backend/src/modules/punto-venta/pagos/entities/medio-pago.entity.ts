import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Nombres de los medios de pago que el sistema conoce. Se cargan como datos iniciales. */
export const NombreMedioPago = {
  Efectivo: 'Efectivo',
  Transferencia: 'Transferencia',
  QR: 'QR',
  BilleteraVirtual: 'Billetera virtual',
} as const;
export type NombreMedioPago =
  (typeof NombreMedioPago)[keyof typeof NombreMedioPago];

@Entity('medio_pago')
export class MedioPago {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60, unique: true })
  nombre!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  descripcion!: string | null;
}
