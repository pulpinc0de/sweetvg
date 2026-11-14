import {
  Check,
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CampanaReactivacion } from './campana-reactivacion.entity';
import { ClienteCampana } from './cliente-campana.entity';

/**
 * Cada vez que corrió la campaña (programada o con "Ejecutar ahora"). Los totales de contactados y
 * reactivados no se guardan: se cuentan desde sus ClienteCampana.
 */
@Entity('ejecucion_campana')
@Check('"umbralAplicadoDias" >= 7')
export class EjecucionCampana {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'timestamptz' })
  fechaEjecucion!: Date;

  /** El umbral de inactividad con el que se eligió a quién escribirle. */
  @Column({ type: 'integer' })
  umbralAplicadoDias!: number;

  @ManyToOne(() => CampanaReactivacion, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  campana!: CampanaReactivacion;

  @OneToMany(() => ClienteCampana, (contacto) => contacto.ejecucion)
  contactos!: ClienteCampana[];
}
