import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Días en los que el negocio no trabaja (vacaciones, feriados). Incluye ambos extremos. */
@Entity('periodo_no_laborable')
@Check('"fechaHasta" >= "fechaDesde"')
export class PeriodoNoLaborable {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Fecha `AAAA-MM-DD`. */
  @Column({ type: 'date' })
  fechaDesde!: string;

  /** Fecha `AAAA-MM-DD`. */
  @Column({ type: 'date' })
  fechaHasta!: string;

  @Column({ type: 'varchar', length: 255 })
  motivo!: string;
}
