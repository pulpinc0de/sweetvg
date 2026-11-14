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

  @ManyToOne(() => SolicitudCotizacion, (solicitud) => solicitud.detalles, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  solicitud!: SolicitudCotizacion;

  @ManyToOne(() => Insumo, { nullable: false, onDelete: 'RESTRICT' })
  insumo!: Insumo;
}
