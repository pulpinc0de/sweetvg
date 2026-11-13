import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { ProduccionVidriera } from '../../stock-vidriera/entities/produccion-vidriera.entity';
import { LoteInsumo } from './lote-insumo.entity';

export const TipoMovimientoInsumo = {
  /** Entrada de un lote comprado. */
  Ingreso: 'Ingreso',
  /** Salida por uso en la elaboración. */
  EgresoConsumo: 'EgresoConsumo',
  /** Salida por desperdicio o rotura. */
  AjusteDesperdicio: 'AjusteDesperdicio',
  /** Baja del saldo de un lote vencido. */
  BajaVencimiento: 'BajaVencimiento',
} as const;
export type TipoMovimientoInsumo =
  (typeof TipoMovimientoInsumo)[keyof typeof TipoMovimientoInsumo];

/** Cada entrada o salida de un lote, con quién la registró. Es inmutable. */
@Entity('movimiento_insumo')
@Check('"cantidad" > 0')
export class MovimientoInsumo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30 })
  tipoMovimiento!: TipoMovimientoInsumo;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    transformer: transformadorNumerico,
  })
  cantidad!: number;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  @Column({ type: 'varchar', length: 200, nullable: true })
  motivo!: string | null;

  @ManyToOne(() => LoteInsumo, { nullable: false, onDelete: 'RESTRICT' })
  lote!: LoteInsumo;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'RESTRICT' })
  usuario!: Usuario;

  /** La producción de vidriera que consumió el insumo, si la salida fue por eso. */
  @ManyToOne(() => ProduccionVidriera, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  produccionVidriera!: ProduccionVidriera | null;
}
