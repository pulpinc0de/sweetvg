import {
  Check,
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { transformadorNumerico } from '../../../../../common/utils/dinero';
import { CampanaReactivacion } from './campana-reactivacion.entity';

/** El grupo al que pertenece un cliente cuando la campaña le escribe. */
export const SegmentoCampana = {
  /** Se registró y nunca compró: cupón de bienvenida. */
  SinCompras: 'SinCompras',
  /** Compró menos veces que `comprasClienteFrecuente`. */
  Ocasional: 'Ocasional',
  /** Compró `comprasClienteFrecuente` veces o más: un buen cliente que se enfrió. */
  Frecuente: 'Frecuente',
} as const;
export type SegmentoCampana =
  (typeof SegmentoCampana)[keyof typeof SegmentoCampana];

/** Límites del porcentaje de un cupón. */
export const PORCENTAJE_CUPON_MINIMO = 1;
export const PORCENTAJE_CUPON_MAXIMO = 50;

/** Los porcentajes con los que nace la campaña (los usa el seed; la migración los repite). */
export const REGLAS_POR_DEFECTO: {
  segmento: SegmentoCampana;
  porcentajePrincipal: number;
  porcentajePrueba: number;
}[] = [
  {
    segmento: SegmentoCampana.SinCompras,
    porcentajePrincipal: 10,
    porcentajePrueba: 15,
  },
  {
    segmento: SegmentoCampana.Ocasional,
    porcentajePrincipal: 10,
    porcentajePrueba: 15,
  },
  {
    segmento: SegmentoCampana.Frecuente,
    porcentajePrincipal: 15,
    porcentajePrueba: 20,
  },
];

/**
 * El descuento del cupón para un grupo de clientes. La campaña alterna el porcentaje principal y
 * el de prueba entre los clientes del grupo, y el reporte de efectividad recomienda el que dejó más
 * ganancia. Hay una regla por grupo.
 */
@Entity('regla_cupon')
@Index(['campana', 'segmento'], { unique: true })
@Check(
  `"porcentajePrincipal" BETWEEN ${PORCENTAJE_CUPON_MINIMO} AND ${PORCENTAJE_CUPON_MAXIMO}`,
)
@Check(
  `"porcentajePrueba" BETWEEN ${PORCENTAJE_CUPON_MINIMO} AND ${PORCENTAJE_CUPON_MAXIMO}`,
)
export class ReglaCupon {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 15 })
  segmento!: SegmentoCampana;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: transformadorNumerico,
  })
  porcentajePrincipal!: number;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: transformadorNumerico,
  })
  porcentajePrueba!: number;

  @ManyToOne(() => CampanaReactivacion, (campana) => campana.reglas, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  campana!: Relation<CampanaReactivacion>;
}
