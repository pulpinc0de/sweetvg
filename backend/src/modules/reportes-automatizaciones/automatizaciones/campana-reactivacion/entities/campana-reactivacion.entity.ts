import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Mensaje para quien hace tiempo no compra. Variables: {nombre_cliente} y {categoria_favorita}. */
export const PLANTILLA_INACTIVOS =
  'Hola {nombre_cliente}:\n\n' +
  'Hace un tiempo que no pasás por SweetVG y te extrañamos. Tenemos novedades en ' +
  '{categoria_favorita} y en toda la vidriera, recién hechas.\n\n' +
  'Te esperamos en el local o en la tienda online. ¡Gracias por elegirnos!';

/** Mensaje para quien se registró y todavía no compró. Variable: {nombre_cliente}. */
export const PLANTILLA_SIN_COMPRAS =
  'Hola {nombre_cliente}:\n\n' +
  'Gracias por registrarte en SweetVG. Todavía no hiciste tu primera compra: te invitamos a ' +
  'conocer nuestras tortas, tartas y mesas dulces, hechas a mano en Eldorado.\n\n' +
  'Podés comprar en la tienda online y retirar en el local, o encargarnos tu torta ' +
  'personalizada. ¡Te esperamos!';

/**
 * Configuración de la campaña de reactivación (MI-03). Hay una sola, que crea el seed con las
 * plantillas de arriba. Nace desactivada: el negocio la activa cuando revisó los mensajes.
 */
@Entity('campana_reactivacion')
@Check('"umbralInactividadDias" >= 7')
@Check('"diaEjecucion" BETWEEN 1 AND 7')
@Check('"diasSeguimiento" >= 1')
export class CampanaReactivacion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Días sin compras (o desde el registro, si nunca compró) para escribirle a un cliente. */
  @Column({ type: 'integer', default: 60 })
  umbralInactividadDias!: number;

  /** Correo para los clientes inactivos. */
  @Column({ type: 'text' })
  plantillaCorreo!: string;

  /** Correo para los clientes que se registraron y nunca compraron. */
  @Column({ type: 'text' })
  plantillaCorreoSinCompras!: string;

  /** 1 = lunes … 7 = domingo. */
  @Column({ type: 'smallint', default: 1 })
  diaEjecucion!: number;

  /** `HH:mm:ss`, hora de Argentina. */
  @Column({ type: 'time', default: '09:00:00' })
  horaEjecucion!: string;

  /** Plazo, desde el contacto, para contar una compra como reactivación. */
  @Column({ type: 'integer', default: 30 })
  diasSeguimiento!: number;

  @Column({ type: 'boolean', default: false })
  activa!: boolean;
}
