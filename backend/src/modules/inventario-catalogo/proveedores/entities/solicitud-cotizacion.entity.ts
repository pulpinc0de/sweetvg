import {
  Column,
  Entity,
  Generated,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DetalleSdc } from './detalle-sdc.entity';
import { Proveedor } from './proveedor.entity';

export const EstadoSolicitudCotizacion = {
  /** El correo con el PDF salió hacia el proveedor. */
  Enviada: 'Enviada',
  /** Se generó, pero el correo no se pudo enviar. */
  ErrorEnvio: 'ErrorEnvio',
  /** El proveedor contestó con sus precios. */
  Respondida: 'Respondida',
} as const;
export type EstadoSolicitudCotizacion =
  (typeof EstadoSolicitudCotizacion)[keyof typeof EstadoSolicitudCotizacion];

/**
 * Solicitud de cotización (SdC) que el sistema envía solo a un proveedor cuando uno o más de sus
 * insumos quedan por debajo del stock mínimo (MI-02).
 */
@Entity('solicitud_cotizacion')
export class SolicitudCotizacion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Número correlativo que figura en el PDF y en el correo (1, 2, 3…). */
  @Column({ type: 'integer', unique: true })
  @Generated('increment')
  numeroSdc!: number;

  /** Cuándo se generó y se intentó enviar. */
  @Column({ type: 'timestamptz' })
  fechaEnvio!: Date;

  /** El correo del proveedor en ese momento: si después lo cambia, queda a dónde se mandó. */
  @Column({ type: 'varchar', length: 254 })
  emailDestino!: string;

  @Column({ type: 'varchar', length: 20 })
  estado!: EstadoSolicitudCotizacion;

  @Column({ type: 'timestamptz', nullable: true })
  fechaRespuesta!: Date | null;

  /** Dónde quedó guardado el PDF en el almacenamiento. Sin ruta si no se pudo guardar. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  rutaPdf!: string | null;

  @ManyToOne(() => Proveedor, { nullable: false, onDelete: 'RESTRICT' })
  proveedor!: Proveedor;

  @OneToMany(() => DetalleSdc, (detalle) => detalle.solicitud, {
    cascade: ['insert'],
  })
  detalles!: DetalleSdc[];
}
