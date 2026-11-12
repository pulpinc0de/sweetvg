import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { EstadoPedido } from './estado-pedido.entity';
import { Pedido } from './pedido.entity';

/** Cada vez que un pedido cambia de estado queda este registro, con quién lo hizo (o sin usuario si fue automático). */
@Entity('cambio_estado_pedido')
@Index('IDX_cambio_estado_pedido', ['pedido', 'fechaHora'])
export class CambioEstadoPedido {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @ManyToOne(() => Pedido, (pedido) => pedido.cambios, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  pedido!: Relation<Pedido>;

  /** El estado al que pasó. */
  @ManyToOne(() => EstadoPedido, { nullable: false, onDelete: 'RESTRICT' })
  estado!: EstadoPedido;

  /** Sin usuario cuando el cambio lo hizo el sistema (por ejemplo, al acreditarse la seña). */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'RESTRICT' })
  usuario!: Usuario | null;
}
