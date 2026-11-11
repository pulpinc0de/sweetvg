import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { SolicitudPedidoOnline } from '../../solicitudes-negocio/entities/solicitud-pedido-online.entity';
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

export const TamanoTorta = {
  Pequeno: 'Pequeno',
  Mediano: 'Mediano',
  Grande: 'Grande',
} as const;
export type TamanoTorta = (typeof TamanoTorta)[keyof typeof TamanoTorta];

export const SaborTorta = {
  Marmolado: 'Marmolado',
  Chocolate: 'Chocolate',
  Cafe: 'Cafe',
  Vainilla: 'Vainilla',
  Limon: 'Limon',
  Otro: 'Otro',
} as const;
export type SaborTorta = (typeof SaborTorta)[keyof typeof SaborTorta];

export const RellenoTorta = {
  DulceDeLeche: 'DulceDeLeche',
  HojaldreYDulceDeLeche: 'HojaldreYDulceDeLeche',
  CremaDeFrutosRojos: 'CremaDeFrutosRojos',
  CremaConFrutilla: 'CremaConFrutilla',
  Nutella: 'Nutella',
  CremaOreo: 'CremaOreo',
  Otro: 'Otro',
} as const;
export type RellenoTorta = (typeof RellenoTorta)[keyof typeof RellenoTorta];

/**
 * Un piso de una torta personalizada. Pertenece a una solicitud o, una vez confirmada, a un
 * pedido (que recibe una copia), nunca a ambos. Las porciones de un piso no se guardan: se calculan.
 */
@Entity('piso_torta')
@Unique(['solicitud', 'numeroPiso'])
@Unique(['pedido', 'numeroPiso'])
@Check('"numeroPiso" BETWEEN 1 AND 5')
@Check('"pesoKg" >= 1')
// Un piso es de una solicitud o de un pedido, nunca de los dos ni de ninguno.
@Check('("solicitudId" IS NULL) <> ("pedidoId" IS NULL)')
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

  @Column({ type: 'varchar', length: 50 })
  tamano!: TamanoTorta;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    transformer: transformadorNumerico,
  })
  pesoKg!: number;

  @Column({ type: 'varchar', length: 20 })
  sabor!: SaborTorta;

  /** Solo si el sabor es "Otro". */
  @Column({ type: 'varchar', length: 80, nullable: true })
  saborPersonalizado!: string | null;

  @Column({ type: 'varchar', length: 30 })
  relleno!: RellenoTorta;

  /** Solo si el relleno es "Otro". No suma al costo automático. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  rellenoPersonalizado!: string | null;

  @ManyToOne(() => SolicitudPedidoOnline, (solicitud) => solicitud.pisos, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  solicitud!: SolicitudPedidoOnline | null;

  @ManyToOne(() => Pedido, (pedido) => pedido.pisos, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  pedido!: Pedido | null;
}
