import {
  Check,
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Proveedor } from '../../proveedores/entities/proveedor.entity';
import { UnidadMedida } from './unidad-medida.entity';

/**
 * Ingrediente o material de empaque del depósito. Su stock actual y su precio vigente no se
 * guardan: se calculan con sus lotes.
 */
@Entity('insumo')
@Check('("stockMinimo" IS NULL) = ("stockMaximo" IS NULL)')
@Check('"stockMinimo" >= 0 AND "stockMinimo" < "stockMaximo"')
export class Insumo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcion!: string | null;

  /** Debajo de este stock se pide cotización al proveedor (MI-02). Sin umbral: `null`. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    nullable: true,
    transformer: transformadorNumerico,
  })
  stockMinimo!: number | null;

  /** Stock óptimo: la reposición pide lo que falta para llegar a este valor. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    nullable: true,
    transformer: transformadorNumerico,
  })
  stockMaximo!: number | null;

  /** Si es perecedero, cada lote que ingresa exige fecha de vencimiento. */
  @Column({ type: 'boolean' })
  esPerecedero!: boolean;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @ManyToOne(() => UnidadMedida, { nullable: false, onDelete: 'RESTRICT' })
  unidadMedida!: UnidadMedida;

  /**
   * Ya no se usa: lo reemplazó la lista de proveedores (decisión del 20/11/2026). Se quita en la
   * migración final.
   */
  @ManyToOne(() => Proveedor, { nullable: true, onDelete: 'RESTRICT' })
  proveedorPrincipal!: Proveedor | null;

  /** Los proveedores que lo venden: a todos se les pide cotización cuando baja del mínimo. */
  @ManyToMany(() => Proveedor)
  @JoinTable({
    name: 'insumo_proveedor',
    joinColumn: { name: 'insumoId' },
    inverseJoinColumn: { name: 'proveedorId' },
  })
  proveedores!: Proveedor[];
}
