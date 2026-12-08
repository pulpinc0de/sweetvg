import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Producto } from './producto.entity';

/** Agrupación del catálogo (tortas, tartas, cajas dulces, etc.). No indica dónde se vende. */
@Entity('categoria_producto')
export class CategoriaProducto {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcion!: string | null;

  @OneToMany(() => Producto, (producto) => producto.categoria)
  productos!: Producto[];
}
