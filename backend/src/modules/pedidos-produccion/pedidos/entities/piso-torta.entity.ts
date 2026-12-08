import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Pedido } from './pedido.entity';

export const FormaTorta = {
  Redonda: 'Redonda',
  Cuadrada: 'Cuadrada',
  Ovalada: 'Ovalada',
  Corazon: 'Corazon',
  Mariposa: 'Mariposa',
  Estrella: 'Estrella',
  Otra: 'Otra',
} as const;
export type FormaTorta = (typeof FormaTorta)[keyof typeof FormaTorta];

/**
 * Un piso de la torta de un pedido personalizado. Las porciones de un piso no se guardan: se
 * calculan.
 */
@Entity('piso_torta')
@Unique(['pedido', 'numeroPiso'])
@Check('"numeroPiso" BETWEEN 1 AND 5')
@Check('"pesoKg" >= 1')
export class PisoTorta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'smallint' })
  numeroPiso!: number;

  @Column({ type: 'varchar', length: 20 })
  forma!: FormaTorta;

  /** Solo si la forma es "Otra". */
  @Column({ type: 'varchar', length: 60, nullable: true })
  formaPersonalizada!: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: transformadorNumerico,
  })
  pesoKg!: number;

  /**
   * El nombre del sabor tal como se eligió de la lista que administra el negocio (OpcionTorta), u
   * "Otro". Se guarda el nombre y no una referencia, para que un cambio posterior en la lista no
   * altere los pedidos ya hechos.
   */
  @Column({ type: 'varchar', length: 60 })
  sabor!: string;

  /** Solo si el sabor es "Otro". */
  @Column({ type: 'varchar', length: 80, nullable: true })
  saborPersonalizado!: string | null;

  /** El nombre del relleno elegido, u "Otro" (igual que el sabor). */
  @Column({ type: 'varchar', length: 60 })
  relleno!: string;

  /** Solo si el relleno es "Otro". No suma al costo automático. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  rellenoPersonalizado!: string | null;

  @ManyToOne(() => Pedido, (pedido) => pedido.pisos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  pedido!: Pedido;
}
