import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const NombreEstadoPedido = {
  /** Confirmado por el negocio: espera que el cliente pague la seña. */
  PendienteDeSena: 'PendienteDeSena',
  Senado: 'Senado',
  EnProduccion: 'EnProduccion',
  ListoParaEntrega: 'ListoParaEntrega',
  Entregado: 'Entregado',
  Cancelado: 'Cancelado',
} as const;
export type NombreEstadoPedido =
  (typeof NombreEstadoPedido)[keyof typeof NombreEstadoPedido];

/** Los estados por los que pasa un pedido. Son datos iniciales del sistema. */
@Entity('estado_pedido')
export class EstadoPedido {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 30, unique: true })
  nombre!: NombreEstadoPedido;

  @Column({ type: 'varchar', length: 200 })
  descripcion!: string;
}
