import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Insumo } from '../../insumos/entities/insumo.entity';
import { SolicitudCotizacion } from './solicitud-cotizacion.entity';

/** Cada insumo pedido en una solicitud de cotización, con la cantidad que falta para reponer. */
@Entity('detalle_sdc')
@Check('"cantidadSolicitada" > 0')
@Check('"precioUnitarioCotizado" IS NULL OR "precioUnitarioCotizado" > 0')
@Check('"cantidadOfrecida" IS NULL OR "cantidadOfrecida" >= 0')
export class DetalleSdc {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Stock máximo menos stock actual, en la unidad del insumo. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    transformer: transformadorNumerico,
  })
  cantidadSolicitada!: number;

  /** El precio por unidad que cotizó el proveedor; null si no respondió o no lo tiene. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  precioUnitarioCotizado!: number | null;

  /** Cuánto puede entregar; null si no respondió, 0 si no lo tiene. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    nullable: true,
    transformer: transformadorNumerico,
  })
  cantidadOfrecida!: number | null;

  /** Cuánto se le adjudicó al cerrar la ronda (puede ser parte de lo pedido); null si nada. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    nullable: true,
    transformer: transformadorNumerico,
  })
  cantidadEncargada!: number | null;

  @ManyToOne(() => SolicitudCotizacion, (solicitud) => solicitud.detalles, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  solicitud!: SolicitudCotizacion;

  @ManyToOne(() => Insumo, { nullable: false, onDelete: 'RESTRICT' })
  insumo!: Insumo;
}
