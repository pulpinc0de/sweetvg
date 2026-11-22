import { Check, Column, Entity, PrimaryColumn } from 'typeorm';
import { transformadorNumerico } from '../../../../common/utils/dinero';

/** Identificador de la única fila de configuración. */
export const ID_CONFIGURACION = 1;

const NUMERICO_PORCENTAJE = {
  type: 'numeric',
  precision: 5,
  scale: 2,
  transformer: transformadorNumerico,
} as const;

/**
 * Parámetros del sistema que edita el Administrador. Hay una sola instancia: el identificador
 * fijo en 1 hace que la base de datos no permita una segunda fila.
 * Cada valor por defecto es el de la tabla de plazos y parámetros del proyecto.
 */
@Entity('configuracion_sistema')
@Check(`"id" = ${ID_CONFIGURACION}`)
@Check('"horasTrabajoPorDia" BETWEEN 1 AND 24')
@Check('"porcentajeDescuentoMaximoEmpleado" BETWEEN 0 AND 100')
export class ConfiguracionSistema {
  @PrimaryColumn({ type: 'integer', default: ID_CONFIGURACION })
  id!: number;

  /** Informativa: no bloquea la toma de pedidos. */
  @Column({ type: 'integer', default: 10 })
  capacidadMaxSemanal!: number;

  @Column({ ...NUMERICO_PORCENTAJE, default: 80 })
  porcentajeAlertaCapacidad!: number;

  @Column({ type: 'integer', default: 4 })
  anticipacionMinimaTortaDias!: number;

  @Column({ type: 'integer', default: 15 })
  anticipacionMinimaMesaDulceDias!: number;

  @Column({ type: 'integer', default: 20 })
  anticipacionMinimaTortaMesaDulceDias!: number;

  /**
   * Hasta cuántos días corridos antes se puede encargar un pedido personalizado (los tres tipos):
   * el precio del pedido queda fijo y los de los insumos cambian. Nunca menor que las mínimas.
   */
  @Column({ type: 'integer', default: 30 })
  anticipacionMaximaDias!: number;

  @Column({ type: 'integer', default: 1 })
  limitePedidosPorCliente!: number;

  @Column({ type: 'integer', default: 2 })
  plazoRespuestaDias!: number;

  @Column({ type: 'integer', default: 48 })
  plazoPagoSenaHoras!: number;

  /** Cuánto se espera la confirmación de un pago online antes de dejarlo pendiente. */
  @Column({ type: 'integer', default: 15 })
  minutosEsperaPago!: number;

  @Column({ ...NUMERICO_PORCENTAJE, default: 50 })
  porcentajeSenaDefecto!: number;

  /** Plazos para cancelar un pedido señado, contados desde que se acredita la seña. */
  @Column({ type: 'integer', default: 24 })
  plazoCancelacionTortaHoras!: number;

  @Column({ type: 'integer', default: 4 })
  plazoCancelacionMesaDulceDias!: number;

  @Column({ type: 'integer', default: 7 })
  plazoCancelacionTortaMesaDulceDias!: number;

  @Column({ type: 'integer', default: 15 })
  diasAlertaVencimiento!: number;

  /** Valor de la hora de trabajo para costear recetas. Lo completa el Administrador. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  costoManoObraHora!: number;

  /** Lo que se suma fijo a cada torta con cubierta de crema, además del precio por kilo. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  montoFijoCubiertaCrema!: number;

  /** Lo que se suma fijo a cada torta con cubierta de pasta de azúcar. */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  montoFijoCubiertaPastaAzucar!: number;

  /** Horas de trabajo por kilo de torta con cubierta de crema (se cobran al valor de la hora). */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  horasManoObraPorKiloCrema!: number;

  /** Horas de trabajo por kilo de torta con cubierta de pasta de azúcar. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: transformadorNumerico,
  })
  horasManoObraPorKiloPastaAzucar!: number;

  /** Los precios se redondean a múltiplos de este valor (por ejemplo, 100). Con 0 no se redondea. */
  @Column({ type: 'integer', default: 0 })
  redondeoPrecios!: number;

  /** Horas de trabajo que rinde un día de producción: convierte las horas de una orden en días. */
  @Column({ type: 'integer', default: 8 })
  horasTrabajoPorDia!: number;

  /**
   * Hasta qué porcentaje puede descontar un Empleado en el mostrador. Con 0 no puede dar
   * descuentos: el Administrador lo habilita. El Administrador puede aplicar cualquier porcentaje.
   */
  @Column({ ...NUMERICO_PORCENTAJE, default: 0 })
  porcentajeDescuentoMaximoEmpleado!: number;

  /**
   * Si el sistema pide cotización solo a los proveedores cuando un insumo baja de su mínimo
   * (MI-02). Apagada, el stock bajo se sigue avisando pero no se envía nada.
   */
  @Column({ type: 'boolean', default: true })
  cotizacionAutomaticaActiva!: boolean;

  /** Cuántas horas tiene el proveedor para cargar sus precios con el enlace (de 1 a 168). */
  @Column({ type: 'integer', default: 48 })
  horasValidezCotizacion!: number;

  /**
   * Si al cerrar una ronda se le encarga solo a los proveedores que ganaron (activo por defecto,
   * decisión del 22/11/2026). Apagado, el Administrador recibe la comparación y encarga desde el
   * panel.
   */
  @Column({ type: 'boolean', default: true })
  encargoAutomaticoActivo!: boolean;
}
