import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Auditoria } from './auditoria.entity';

/** Lo que guarda la base en lugar del valor de una contraseña o una clave. */
export const VALOR_PROTEGIDO = '[protegido]';

/** Un campo que cambió en una acción auditada, con su valor anterior y su valor nuevo. */
@Entity('detalle_auditoria')
export class DetalleAuditoria {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  campoModificado!: string;

  /** Nulo en un alta o si el campo estaba vacío. */
  @Column({ type: 'text', nullable: true })
  valorAnterior!: string | null;

  /** Nulo en una baja o si el campo quedó vacío. */
  @Column({ type: 'text', nullable: true })
  valorNuevo!: string | null;

  @ManyToOne(() => Auditoria, (auditoria) => auditoria.detalles, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  auditoria!: Relation<Auditoria>;
}
