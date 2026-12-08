import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { Producto } from '../../productos/entities/producto.entity';
import { EscalaReceta } from '../../recetas/entities/escala-receta.entity';

/**
 * Lo que se elaboró para la vitrina: cuántas tandas de qué escala. Suma stock al producto y
 * descuenta de los lotes los insumos de la receta (cada descuento es un movimiento de insumo).
 */
@Entity('produccion_vidriera')
@Check('"cantidadEscalas" > 0')
export class ProduccionVidriera {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @Column({ type: 'integer' })
  cantidadEscalas!: number;

  @ManyToOne(() => Producto, { nullable: false, onDelete: 'RESTRICT' })
  producto!: Producto;

  @ManyToOne(() => EscalaReceta, { nullable: false, onDelete: 'RESTRICT' })
  escala!: EscalaReceta;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'RESTRICT' })
  usuario!: Usuario;
}
