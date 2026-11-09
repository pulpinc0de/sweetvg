import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

/**
 * Un tramo de atención de un día de la semana. Un día con horario cortado (mañana y tarde)
 * tiene un registro por tramo.
 */
@Entity('horario_atencion')
@Unique(['diaSemana', 'horaDesde'])
@Check('"diaSemana" BETWEEN 1 AND 7')
@Check('"horaHasta" > "horaDesde"')
export class HorarioAtencion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** 1 = lunes … 7 = domingo. */
  @Column({ type: 'smallint' })
  diaSemana!: number;

  /** Hora `HH:mm:ss`. */
  @Column({ type: 'time' })
  horaDesde!: string;

  /** Hora `HH:mm:ss`. */
  @Column({ type: 'time' })
  horaHasta!: string;
}
