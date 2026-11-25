import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { transformadorNumerico } from '../../../../../common/utils/dinero';
import { Cliente } from '../../../../clientes/entities/cliente.entity';
import { CategoriaProducto } from '../../../../inventario-catalogo/productos/entities/categoria-producto.entity';
import { Venta } from '../../../../punto-venta/ventas/entities/venta.entity';
import { EjecucionCampana } from './ejecucion-campana.entity';
import type { SegmentoCampana } from './regla-cupon.entity';

export const EstadoClienteCampana = {
  /** Recibió el correo y todavía está dentro del plazo de seguimiento. */
  Contactado: 'Contactado',
  /** Compró dentro del plazo de seguimiento. */
  Reactivado: 'Reactivado',
  /** Pasó el plazo de seguimiento sin comprar. */
  NoRespondio: 'NoRespondio',
} as const;
export type EstadoClienteCampana =
  (typeof EstadoClienteCampana)[keyof typeof EstadoClienteCampana];

/** Largo del código del cupón (letras y números, sin los que se confunden). */
export const LARGO_CODIGO_CUPON = 8;

/**
 * El seguimiento de un cliente en una ejecución de la campaña, con su cupón: personal, de un solo
 * uso, para su categoría favorita (o toda la vidriera) y con vencimiento. Los contactos anteriores
 * al cupón (25/11/2026) no lo tienen.
 */
@Entity('cliente_campana')
@Index(['ejecucion', 'cliente'], { unique: true })
// El cupón se guarda completo (código, porcentaje y vencimiento) o no se guarda.
@Check(
  '("codigoCupon" IS NULL) = ("porcentajeCupon" IS NULL) AND ("codigoCupon" IS NULL) = ("fechaVencimientoCodigo" IS NULL)',
)
@Check('"porcentajeCupon" BETWEEN 1 AND 50')
@Check('"ventaCuponId" IS NULL OR "codigoCupon" IS NOT NULL')
export class ClienteCampana {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Cuándo salió el correo. */
  @Column({ type: 'timestamptz' })
  fechaContacto!: Date;

  /** Cuándo compró dentro del plazo; nula si no lo hizo. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaReactivacion!: Date | null;

  @Column({ type: 'varchar', length: 15 })
  estado!: EstadoClienteCampana;

  /** El grupo del cliente al escribirle: define el mensaje y el descuento del cupón. */
  @Column({ type: 'varchar', length: 15 })
  segmento!: SegmentoCampana;

  @Column({ type: 'varchar', length: 12, nullable: true, unique: true })
  codigoCupon!: string | null;

  /** El descuento que le tocó (el principal o el de prueba de su grupo). */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: transformadorNumerico,
  })
  porcentajeCupon!: number | null;

  /**
   * Hasta cuándo vale el cupón. Se guarda al enviarlo (contacto + días de seguimiento): si después
   * cambian los días de seguimiento, el cupón ya enviado no cambia.
   */
  @Column({ type: 'timestamptz', nullable: true })
  fechaVencimientoCodigo!: Date | null;

  /** Cuándo se le recordó que el cupón está por vencer; nula si todavía no. */
  @Column({ type: 'timestamptz', nullable: true })
  fechaRecordatorio!: Date | null;

  @ManyToOne(() => EjecucionCampana, (ejecucion) => ejecucion.contactos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  ejecucion!: Relation<EjecucionCampana>;

  @ManyToOne(() => Cliente, { nullable: false, onDelete: 'RESTRICT' })
  cliente!: Cliente;

  /** La categoría en la que vale el cupón; nula = toda la vidriera. */
  @ManyToOne(() => CategoriaProducto, { nullable: true, onDelete: 'RESTRICT' })
  categoriaCupon!: CategoriaProducto | null;

  /**
   * La venta en la que se usó el cupón. Si esa venta se anula o su pago online no se concreta, el
   * cupón vuelve a estar disponible (mientras no venza) y puede pasar a otra venta.
   */
  @OneToOne(() => Venta, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn()
  ventaCupon!: Venta | null;
}
