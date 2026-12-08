import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Cliente } from '../../../clientes/entities/cliente.entity';
import { ItemCarrito } from './item-carrito.entity';

export const EstadoCarrito = {
  /** El que el cliente está armando. Solo puede haber uno por cliente. */
  Activo: 'Activo',
  /** Ya se convirtió en una compra. */
  Convertido: 'Convertido',
} as const;
export type EstadoCarrito = (typeof EstadoCarrito)[keyof typeof EstadoCarrito];

@Entity('carrito_online')
// Un cliente tiene a lo sumo un carrito activo; los ya convertidos en compra no cuentan.
@Index('UQ_carrito_activo_por_cliente', ['cliente'], {
  unique: true,
  where: `"estado" = 'Activo'`,
})
export class CarritoOnline {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaCreacion!: Date;

  @Column({ type: 'timestamptz' })
  fechaUltimaModificacion!: Date;

  @Column({ type: 'varchar', length: 20, default: EstadoCarrito.Activo })
  estado!: EstadoCarrito;

  @ManyToOne(() => Cliente, { nullable: false, onDelete: 'RESTRICT' })
  cliente!: Cliente;

  @OneToMany(() => ItemCarrito, (item) => item.carrito)
  items!: ItemCarrito[];
}
