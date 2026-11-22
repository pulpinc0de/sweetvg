import {
  Column,
  Entity,
  Generated,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SolicitudCotizacion } from './solicitud-cotizacion.entity';

export const EstadoRondaCotizacion = {
  /** Los proveedores todavía pueden cargar sus precios. */
  Abierta: 'Abierta',
  /** Respondieron todos o venció el plazo: ya está la comparación. */
  Cerrada: 'Cerrada',
  /** Se encargó a los proveedores que ganaron. */
  Encargada: 'Encargada',
} as const;
export type EstadoRondaCotizacion =
  (typeof EstadoRondaCotizacion)[keyof typeof EstadoRondaCotizacion];

/**
 * Las solicitudes de cotización que se mandan juntas cuando uno o más insumos bajan de su mínimo:
 * una por proveedor. Agruparlas permite comparar los precios de cada insumo y elegir a quién
 * encargarle (decisión del 20/11/2026).
 */
@Entity('ronda_cotizacion')
export class RondaCotizacion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Número correlativo que ve el Administrador (1, 2, 3…). */
  @Column({ type: 'integer', unique: true })
  @Generated('increment')
  numero!: number;

  @Column({ type: 'timestamptz' })
  fechaCreacion!: Date;

  /** Cuándo se cerró la comparación; null mientras está abierta. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaCierre!: Date | null;

  @Column({ type: 'varchar', length: 20 })
  estado!: EstadoRondaCotizacion;

  @OneToMany(() => SolicitudCotizacion, (solicitud) => solicitud.ronda)
  solicitudes!: SolicitudCotizacion[];
}
