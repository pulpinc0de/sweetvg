import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { Insumo } from '../../insumos/entities/insumo.entity';

export const OrigenPrecioInsumo = {
  CompraLote: 'CompraLote',
  Cotizacion: 'Cotizacion',
} as const;
export type OrigenPrecioInsumo =
  (typeof OrigenPrecioInsumo)[keyof typeof OrigenPrecioInsumo];

/**
 * Cada precio que tuvo un insumo y desde cuándo. El vigente es el que no tiene `fechaHasta`.
 * Los registros no se modifican ni se borran: al cambiar el precio se cierra el anterior.
 */
@Entity('historial_precio_insumo')
@Check('"precioUnitario" > 0')
export class HistorialPrecioInsumo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  precioUnitario!: number;

  @Column({ type: 'timestamptz' })
  fechaDesde!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  fechaHasta!: Date | null;

  @Column({ type: 'varchar', length: 20 })
  origen!: OrigenPrecioInsumo;

  @ManyToOne(() => Insumo, { nullable: false, onDelete: 'RESTRICT' })
  insumo!: Insumo;

  /** Quién lo registró. Sin usuario si lo hizo un proceso automático. */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'RESTRICT' })
  usuario!: Usuario | null;
}
