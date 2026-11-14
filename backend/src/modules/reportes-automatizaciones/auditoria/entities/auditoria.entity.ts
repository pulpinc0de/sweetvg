import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';
import { DetalleAuditoria } from './detalle-auditoria.entity';
import { TipoAccionAuditoria } from './tipo-accion-auditoria.entity';

/**
 * Una acción registrada: quién (o el sistema), cuándo, desde qué IP y sobre qué dato. Es inmutable:
 * un trigger de la base impide modificarla o borrarla. Los cambios de datos los registran triggers
 * en las tablas auditadas; los eventos (sesiones, consultas de reportes), el servicio de auditoría.
 */
@Entity('auditoria')
@Index(['fechaHora'])
export class Auditoria {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaHora!: Date;

  /** El concepto afectado ("Venta", "Producto") o el reporte consultado. */
  @Column({ type: 'varchar', length: 60 })
  entidadAfectada!: string;

  /** El identificador del dato afectado; nulo en los eventos que no tocan un dato puntual. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  idRegistroAfectado!: string | null;

  @Column({ type: 'varchar', length: 45, nullable: true })
  direccionIP!: string | null;

  /** Nulo en las acciones automáticas ("Sistema"). */
  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  usuario!: Relation<Usuario> | null;

  @ManyToOne(() => TipoAccionAuditoria, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  tipoAccion!: TipoAccionAuditoria;

  @OneToMany(() => DetalleAuditoria, (detalle) => detalle.auditoria)
  detalles!: DetalleAuditoria[];
}
