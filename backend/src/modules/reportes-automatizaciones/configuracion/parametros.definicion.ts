import type { ConfiguracionSistema } from './entities/configuracion-sistema.entity';

/**
 * Los parámetros numéricos que el Administrador puede ver y cambiar. El interruptor de la
 * cotización automática no es un número: se cambia por separado.
 */
export type ClaveParametro = Exclude<
  keyof ConfiguracionSistema,
  'id' | 'cotizacionAutomaticaActiva'
>;

export type GrupoParametro =
  | 'Pedidos y plazos'
  | 'Precios y producción'
  | 'Capacidad y alertas'
  | 'Descuentos';

export interface DefinicionParametro {
  clave: ClaveParametro;
  grupo: GrupoParametro;
  etiqueta: string;
  descripcion: string;
  /** Lo que se escribe junto al valor: "días", "%", "$"… */
  unidad: string;
  /** Si solo admite números enteros; si no, hasta dos decimales. */
  entero: boolean;
  minimo: number;
  maximo: number;
}

/**
 * Fuente única de los parámetros: de acá salen las validaciones del DTO y lo que se le informa
 * a la pantalla (nombre, explicación, unidad y rango), para que las reglas no se repitan.
 */
export const DEFINICIONES_PARAMETROS: DefinicionParametro[] = [
  {
    clave: 'anticipacionMinimaTortaDias',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Anticipación mínima: solo torta',
    descripcion:
      'Con cuántos días de anticipación como mínimo se puede pedir una torta.',
    unidad: 'días',
    entero: true,
    minimo: 0,
    maximo: 365,
  },
  {
    clave: 'anticipacionMinimaMesaDulceDias',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Anticipación mínima: solo mesa dulce',
    descripcion:
      'Con cuántos días de anticipación como mínimo se puede pedir una mesa dulce.',
    unidad: 'días',
    entero: true,
    minimo: 0,
    maximo: 365,
  },
  {
    clave: 'anticipacionMinimaTortaMesaDulceDias',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Anticipación mínima: torta con mesa dulce',
    descripcion:
      'Con cuántos días de anticipación como mínimo se puede pedir una torta con mesa dulce.',
    unidad: 'días',
    entero: true,
    minimo: 0,
    maximo: 365,
  },
  {
    clave: 'plazoRespuestaDias',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Plazo de respuesta a una solicitud',
    descripcion:
      'Días que tiene el negocio para responder una solicitud. Pasado ese plazo, la solicitud vence.',
    unidad: 'días',
    entero: true,
    minimo: 1,
    maximo: 30,
  },
  {
    clave: 'plazoPagoSenaHoras',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Plazo para pagar la seña',
    descripcion:
      'Horas que tiene el cliente para pagar la seña desde que se confirma su pedido. Si no la paga, el pedido se cancela. Vale para los pedidos que se confirmen de ahora en adelante.',
    unidad: 'horas',
    entero: true,
    minimo: 1,
    maximo: 720,
  },
  {
    clave: 'porcentajeSenaDefecto',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Porcentaje de la seña',
    descripcion:
      'Porcentaje del total del pedido que se cobra como seña. Vale para los pedidos que se confirmen de ahora en adelante.',
    unidad: '%',
    entero: false,
    minimo: 1,
    maximo: 100,
  },
  {
    clave: 'plazoCancelacionTortaHoras',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Plazo de cancelación: solo torta',
    descripcion:
      'Horas que tiene el cliente para cancelar una torta desde que se acredita la seña, si todavía no entró en producción. Vale para los pedidos que se confirmen de ahora en adelante.',
    unidad: 'horas',
    entero: true,
    minimo: 1,
    maximo: 168,
  },
  {
    clave: 'plazoCancelacionMesaDulceDias',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Plazo de cancelación: solo mesa dulce',
    descripcion:
      'Días que tiene el cliente para cancelar una mesa dulce desde que se acredita la seña, si todavía no entró en producción. Vale para los pedidos que se confirmen de ahora en adelante.',
    unidad: 'días',
    entero: true,
    minimo: 1,
    maximo: 60,
  },
  {
    clave: 'plazoCancelacionTortaMesaDulceDias',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Plazo de cancelación: torta con mesa dulce',
    descripcion:
      'Días que tiene el cliente para cancelar una torta con mesa dulce desde que se acredita la seña, si todavía no entró en producción. Vale para los pedidos que se confirmen de ahora en adelante.',
    unidad: 'días',
    entero: true,
    minimo: 1,
    maximo: 60,
  },
  {
    clave: 'limitePedidosPorCliente',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Pedidos personalizados activos por cliente',
    descripcion:
      'Cuántos pedidos personalizados puede tener en curso un mismo cliente a la vez.',
    unidad: 'pedidos',
    entero: true,
    minimo: 1,
    maximo: 20,
  },
  {
    clave: 'minutosEsperaPago',
    grupo: 'Pedidos y plazos',
    etiqueta: 'Espera de la confirmación de un pago online',
    descripcion:
      'Minutos que se espera la confirmación de MercadoPago antes de dejar el pago como pendiente.',
    unidad: 'minutos',
    entero: true,
    minimo: 1,
    maximo: 1440,
  },
  {
    clave: 'costoManoObraHora',
    grupo: 'Precios y producción',
    etiqueta: 'Valor de la hora de trabajo',
    descripcion:
      'Lo que vale una hora de trabajo. Con este valor se estima la mano de obra de las tortas y se costean las recetas.',
    unidad: '$',
    entero: false,
    minimo: 0,
    maximo: 9_999_999,
  },
  {
    clave: 'redondeoPrecios',
    grupo: 'Precios y producción',
    etiqueta: 'Redondeo de precios',
    descripcion:
      'Los precios se redondean a múltiplos de este valor (por ejemplo, 100). Con 0 no se redondea.',
    unidad: '$',
    entero: true,
    minimo: 0,
    maximo: 100_000,
  },
  {
    clave: 'horasTrabajoPorDia',
    grupo: 'Precios y producción',
    etiqueta: 'Horas de trabajo por día',
    descripcion:
      'Horas que rinde un día de producción. Con este valor se calcula cuántos días lleva elaborar un pedido.',
    unidad: 'horas',
    entero: true,
    minimo: 1,
    maximo: 24,
  },
  {
    clave: 'capacidadMaxSemanal',
    grupo: 'Capacidad y alertas',
    etiqueta: 'Capacidad máxima semanal',
    descripcion:
      'Cantidad de pedidos por semana que el negocio puede producir. Es solo informativa: no impide tomar pedidos.',
    unidad: 'pedidos',
    entero: true,
    minimo: 1,
    maximo: 1000,
  },
  {
    clave: 'porcentajeAlertaCapacidad',
    grupo: 'Capacidad y alertas',
    etiqueta: 'Alerta de capacidad',
    descripcion:
      'Porcentaje de la capacidad semanal a partir del cual se avisa que la agenda se está llenando.',
    unidad: '%',
    entero: false,
    minimo: 1,
    maximo: 100,
  },
  {
    clave: 'diasAlertaVencimiento',
    grupo: 'Capacidad y alertas',
    etiqueta: 'Alerta de lotes por vencer',
    descripcion:
      'Con cuántos días de anticipación se avisa que un lote de insumos está por vencer.',
    unidad: 'días',
    entero: true,
    minimo: 1,
    maximo: 365,
  },
  {
    clave: 'porcentajeDescuentoMaximoEmpleado',
    grupo: 'Descuentos',
    etiqueta: 'Descuento máximo del Empleado',
    descripcion:
      'Hasta qué porcentaje puede descontar un Empleado en el mostrador. Con 0 no puede dar descuentos. El Administrador puede aplicar cualquier porcentaje.',
    unidad: '%',
    entero: false,
    minimo: 0,
    maximo: 100,
  },
];

export const DEFINICION_POR_CLAVE = new Map(
  DEFINICIONES_PARAMETROS.map((d) => [d.clave, d]),
);

/** Un parámetro tal como lo muestra la pantalla: su valor actual y lo que hace falta para editarlo. */
export interface ParametroVista extends DefinicionParametro {
  valor: number;
}

export function aVistaDeParametros(
  config: ConfiguracionSistema,
): ParametroVista[] {
  return DEFINICIONES_PARAMETROS.map((definicion) => ({
    ...definicion,
    valor: config[definicion.clave],
  }));
}
