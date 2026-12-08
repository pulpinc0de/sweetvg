import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Proveedor } from '../../proveedores/entities/proveedor.entity';
import { Insumo } from './insumo.entity';

export const EstadoLote = {
  /** Tiene saldo y no venció: se puede consumir. */
  Vigente: 'Vigente',
  /** Se consumió por completo. */
  Agotado: 'Agotado',
  /** Pasó su fecha de vencimiento: no se consume, se da de baja. */
  Vencido: 'Vencido',
} as const;
export type EstadoLote = (typeof EstadoLote)[keyof typeof EstadoLote];

/** Una compra de un insumo que ingresó al depósito. El stock del insumo es la suma de sus lotes vigentes. */
@Entity('lote_insumo')
@Check('"cantidadInicial" > 0')
@Check('"cantidadRestante" >= 0 AND "cantidadRestante" <= "cantidadInicial"')
@Check('"precioUnitarioCompra" > 0')
export class LoteInsumo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaIngreso!: Date;

  /** Obligatoria si el insumo es perecedero (`AAAA-MM-DD`). */
  @Column({ type: 'date', nullable: true })
  fechaVencimiento!: string | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    transformer: transformadorNumerico,
  })
  cantidadInicial!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    transformer: transformadorNumerico,
  })
  cantidadRestante!: number;

  /** Precio por unidad del insumo. El del último lote ingresado es el precio vigente. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: transformadorNumerico,
  })
  precioUnitarioCompra!: number;

  @Column({ type: 'varchar', length: 20 })
  estado!: EstadoLote;

  @ManyToOne(() => Insumo, { nullable: false, onDelete: 'RESTRICT' })
  insumo!: Insumo;

  @ManyToOne(() => Proveedor, { nullable: true, onDelete: 'RESTRICT' })
  proveedor!: Proveedor | null;
}
