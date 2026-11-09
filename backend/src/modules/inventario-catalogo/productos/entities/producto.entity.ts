import {
  Check,
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { CategoriaProducto } from './categoria-producto.entity';
import { ComponenteProducto } from './componente-producto.entity';
import { ModalidadProducto } from './modalidad-producto.entity';

export const TipoProducto = {
  /** Se elabora con una receta (tortas, tartas, medialunas, cupcakes...). */
  Elaborado: 'Elaborado',
  /** Se compone de otros productos del catálogo (cajas y packs). */
  Compuesto: 'Compuesto',
} as const;
export type TipoProducto = (typeof TipoProducto)[keyof typeof TipoProducto];

@Entity('producto')
@Check(
  '"porcentajeGastosIndirectos" >= 0 AND "porcentajeGastosIndirectos" <= 100',
)
@Check('"porcentajeMargen" >= 0')
export class Producto {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcion!: string | null;

  /** Rutas de las imágenes (hasta 5). Quien las muestra decide cómo servirlas. */
  @Column({ type: 'text', array: true, default: () => "'{}'" })
  imagenes!: string[];

  @Column({ type: 'varchar', length: 20 })
  tipoProducto!: TipoProducto;

  /** Se vende en el mostrador y en la compra online. */
  @Column({ type: 'boolean', default: false })
  vendeEnVidriera!: boolean;

  /** Se ofrece como mesa dulce en los pedidos personalizados. */
  @Column({ type: 'boolean', default: false })
  vendeEnMesaDulce!: boolean;

  /** Unidad en la que se cuenta el stock (por ejemplo, "porción" o "unidad"). */
  @Column({ type: 'varchar', length: 30 })
  unidadBase!: string;

  @Column({ type: 'integer', default: 60 })
  escalaMaximaMesaDulce!: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  porcentajeGastosIndirectos!: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  porcentajeMargen!: number;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @ManyToOne(() => CategoriaProducto, (categoria) => categoria.productos, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  categoria!: CategoriaProducto;

  @OneToMany(() => ModalidadProducto, (modalidad) => modalidad.producto)
  modalidades!: ModalidadProducto[];

  @OneToMany(() => ComponenteProducto, (componente) => componente.producto)
  componentes!: ComponenteProducto[];
}
