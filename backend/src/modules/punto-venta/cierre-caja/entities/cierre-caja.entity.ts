import {
  Check,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';
import { Usuario } from '../../../seguridad-acceso/empleados/entities/usuario.entity';

const columnaDeMonto = {
  type: 'numeric',
  precision: 12,
  scale: 2,
  transformer: transformadorNumerico,
} as const;

/**
 * El cierre de caja de un día: lo cobrado en el mostrador, por medio de pago. Una vez registrado
 * no cambia. Hay uno por día como máximo.
 */
@Entity('cierre_caja')
@Check(
  '"totalEfectivo" >= 0 AND "totalTransferencia" >= 0 AND "totalQR" >= 0 AND "totalDescuentos" >= 0 AND "totalGeneral" >= 0',
)
export class CierreCaja {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Día del cierre (`AAAA-MM-DD`, hora de Argentina). */
  @Column({ type: 'date', unique: true })
  fecha!: string;

  /** Hora en que se confirmó (`HH:mm:ss`, hora de Argentina). */
  @Column({ type: 'time' })
  hora!: string;

  @Column(columnaDeMonto)
  totalEfectivo!: number;

  @Column(columnaDeMonto)
  totalTransferencia!: number;

  @Column(columnaDeMonto)
  totalQR!: number;

  /** Lo descontado en las ventas del cierre (sin contar las anuladas). */
  @Column(columnaDeMonto)
  totalDescuentos!: number;

  /** Lo efectivamente cobrado: efectivo + transferencia + QR. */
  @Column(columnaDeMonto)
  totalGeneral!: number;

  /** Quien confirmó el cierre. */
  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'RESTRICT' })
  usuario!: Usuario;
}
