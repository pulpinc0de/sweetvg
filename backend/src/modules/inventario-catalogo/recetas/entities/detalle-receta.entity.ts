import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Insumo } from '../../insumos/entities/insumo.entity';
import { UnidadMedida } from '../../insumos/entities/unidad-medida.entity';
import { EscalaReceta } from './escala-receta.entity';

/**
 * Cuánto lleva una escala de un insumo. La unidad puede ser la del insumo o su equivalente
 * (gramos para un insumo en kilos, mililitros para uno en litros).
 */
@Entity('detalle_receta')
@Unique(['escala', 'insumo'])
@Check('"cantidadRequerida" > 0')
export class DetalleReceta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 3,
    transformer: transformadorNumerico,
  })
  cantidadRequerida!: number;

  @ManyToOne(() => EscalaReceta, (escala) => escala.detalles, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  escala!: EscalaReceta;

  @ManyToOne(() => Insumo, { nullable: false, onDelete: 'RESTRICT' })
  insumo!: Insumo;

  @ManyToOne(() => UnidadMedida, { nullable: false, onDelete: 'RESTRICT' })
  unidadMedida!: UnidadMedida;
}
