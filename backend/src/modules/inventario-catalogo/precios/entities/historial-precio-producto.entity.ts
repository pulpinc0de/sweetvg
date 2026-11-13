import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { ModalidadProducto } from '../../productos/entities/modalidad-producto.entity';

export const MotivoPrecioProducto = {
  Alta: 'Alta',
  /** Lo cambió el Administrador al modificar el producto (ajuste manual). */
  AjustePrecio: 'AjustePrecio',
  /** Cambió el precio de un insumo de su receta. */
  CambioCostoInsumos: 'CambioCostoInsumos',
  ActualizacionPorcentual: 'ActualizacionPorcentual',
  Reactivacion: 'Reactivacion',
} as const;
export type MotivoPrecioProducto =
  (typeof MotivoPrecioProducto)[keyof typeof MotivoPrecioProducto];

/**
 * Costo y precio de venta de una presentación y desde cuándo. El vigente es el que no tiene
 * `fechaHasta`. Los registros no se modifican ni se borran: al cambiar se cierra el anterior.
 */
@Entity('historial_precio_producto')
@Check('"costoTotal" >= 0')
@Check('"precioVenta" > 0')
export class HistorialPrecioProducto {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** `null` si el producto no tiene costo calculado (por ejemplo, una cubierta sin receta). */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  costoTotal!: number | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  precioVenta!: number;

  @Column({ type: 'timestamptz' })
  fechaDesde!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  fechaHasta!: Date | null;

  @Column({ type: 'varchar', length: 30 })
  motivo!: MotivoPrecioProducto;

  @ManyToOne(() => ModalidadProducto, { nullable: false, onDelete: 'RESTRICT' })
  modalidad!: ModalidadProducto;

  /** Quién lo registró. Sin usuario si lo hizo un proceso automático. */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'RESTRICT' })
  usuario!: Usuario | null;
}
