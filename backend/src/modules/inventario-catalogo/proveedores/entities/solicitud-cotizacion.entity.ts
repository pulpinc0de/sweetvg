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
import { RondaCotizacion } from './ronda-cotizacion.entity';

export const EstadoSolicitudCotizacion = {
  /** El correo con el PDF salió hacia el proveedor. */
  Enviada: 'Enviada',
  /** Se generó, pero el correo no se pudo enviar. */
  ErrorEnvio: 'ErrorEnvio',
  /** El proveedor cargó sus precios y cantidades. */
  Respondida: 'Respondida',
  /** Se cerró la ronda sin que el proveedor respondiera. */
  Vencida: 'Vencida',
} as const;
export type EstadoSolicitudCotizacion =
  (typeof EstadoSolicitudCotizacion)[keyof typeof EstadoSolicitudCotizacion];

/** Cómo calificó el Administrador al proveedor en un encargo: Bajo, Medio o Alto (valen 1, 2 y 3). */
export const NivelCalificacion = {
  Bajo: 'Bajo',
  Medio: 'Medio',
  Alto: 'Alto',
} as const;
export type NivelCalificacion =
  (typeof NivelCalificacion)[keyof typeof NivelCalificacion];

/**
 * Solicitud de cotización (SdC) que el sistema envía a cada proveedor de los insumos que quedan
 * por debajo del stock mínimo (MI-02). El proveedor responde con un enlace propio, sin usuario.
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

  /** Dónde quedó guardado el PDF en el almacenamiento. Sin ruta si no se pudo guardar. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  rutaPdf!: string | null;

  /**
   * El enlace con el que el proveedor responde, guardado cifrado (SHA-256): el original solo viaja
   * en el correo. Null en las solicitudes anteriores a las rondas.
   */
  @Column({ type: 'varchar', length: 64, nullable: true, unique: true })
  tokenAcceso!: string | null;

  /** Hasta cuándo sirve el enlace. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaVencimiento!: Date | null;

  /** La última vez que el proveedor cargó o corrigió sus precios. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaRespuesta!: Date | null;

  /** Cuándo se le encargó lo que ganó. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaEncargo!: Date | null;

  /** La calificación del encargo: velocidad de despacho, precio y calidad. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  calificacionDespacho!: NivelCalificacion | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  calificacionPrecio!: NivelCalificacion | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  calificacionCalidad!: NivelCalificacion | null;

  @Column({ type: 'timestamptz', nullable: true })
  fechaCalificacion!: Date | null;

  @ManyToOne(() => Proveedor, { nullable: false, onDelete: 'RESTRICT' })
  proveedor!: Proveedor;

  /** La ronda con la que se comparan los precios. Null en las solicitudes anteriores a las rondas. */
  @ManyToOne(() => RondaCotizacion, (ronda) => ronda.solicitudes, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  ronda!: RondaCotizacion | null;

  @OneToMany(() => DetalleSdc, (detalle) => detalle.solicitud, {
    cascade: ['insert'],
  })
  detalles!: DetalleSdc[];
}
