import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export const TipoOpcionTorta = {
  /** Sabor del bizcochuelo. */
  Sabor: 'Sabor',
  Relleno: 'Relleno',
} as const;
export type TipoOpcionTorta =
  (typeof TipoOpcionTorta)[keyof typeof TipoOpcionTorta];

/** Lo que se elige cuando el sabor o el relleno no está en la lista: va con un texto libre. */
export const OPCION_OTRA = 'Otro';

/**
 * Un sabor o un relleno que se ofrece para la torta personalizada. Los administra el negocio en
 * Parámetros. No cambian el precio: la torta se cobra por kilo según la cubierta. Cada piso guarda
 * el nombre que se eligió, así un cambio posterior no altera los pedidos ya hechos. El nombre no se
 * repite dentro de un mismo tipo (sin distinguir mayúsculas, tildes ni espacios).
 */
@Entity('opcion_torta')
// Índice único sobre (tipo, lower(nombre)): lo crea la migración AgregarOpcionesDeTorta.
@Index('UQ_opcion_torta_tipo_nombre', { synchronize: false })
export class OpcionTorta {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 60 })
  nombre!: string;

  @Column({ type: 'varchar', length: 10 })
  tipo!: TipoOpcionTorta;

  /** Desactivada, deja de ofrecerse; los pedidos que ya la tienen la conservan. */
  @Column({ type: 'boolean', default: true })
  activo!: boolean;
}
