import { sumarMontos } from '../../../common/utils/dinero';
import type { ConfiguracionSistema } from '../../reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import {
  EstadoPago,
  type Pago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import type { Pedido } from './entities/pedido.entity';

const MS_POR_HORA = 3_600_000;
const HORAS_POR_DIA = 24;

export type PlazosDeCancelacion = Pick<
  ConfiguracionSistema,
  | 'plazoCancelacionTortaHoras'
  | 'plazoCancelacionMesaDulceDias'
  | 'plazoCancelacionTortaMesaDulceDias'
>;

/**
 * Cuántas horas, desde que se acredita la seña, se puede cancelar un pedido de este tipo según
 * los parámetros vigentes. Se guarda en el pedido al crearlo, así un cambio posterior del
 * parámetro no altera el plazo que el cliente ya conoce.
 */
export function plazoCancelacionHorasDe(
  tipo: TipoPedido,
  config: PlazosDeCancelacion,
): number {
  switch (tipo) {
    case TipoPedido.Torta:
      return config.plazoCancelacionTortaHoras;
    case TipoPedido.MesaDulce:
      return config.plazoCancelacionMesaDulceDias * HORAS_POR_DIA;
    default:
      return config.plazoCancelacionTortaMesaDulceDias * HORAS_POR_DIA;
  }
}

/** El plazo en palabras: en días si son días enteros (más de uno), si no en horas. */
export function textoDePlazo(horas: number): string {
  if (horas > HORAS_POR_DIA && horas % HORAS_POR_DIA === 0) {
    return `${horas / HORAS_POR_DIA} días`;
  }
  return horas === 1 ? '1 hora' : `${horas} horas`;
}

/** Hasta cuándo se puede cancelar el pedido; nulo mientras no se acreditó la seña. */
export function calcularFechaLimiteCancelacion(
  plazoCancelacionHoras: number,
  fechaAcreditacionSena: Date | null,
): Date | null {
  if (!fechaAcreditacionSena) return null;
  return new Date(
    fechaAcreditacionSena.getTime() + plazoCancelacionHoras * MS_POR_HORA,
  );
}

/** Lo que el cliente ya pagó del pedido: la suma de los pagos completados. */
export function calcularMontoAbonado(pagos: readonly Pago[]): number {
  return sumarMontos(
    pagos.filter((p) => p.estado === EstadoPago.Completado).map((p) => p.monto),
  );
}

/** Cómo va el pago de un pedido. No se guarda: sale de sus pagos. */
export const EstadoDePago = {
  SinPagos: 'SinPagos',
  SenaPagada: 'SenaPagada',
  PagadoCompleto: 'PagadoCompleto',
} as const;
export type EstadoDePago = (typeof EstadoDePago)[keyof typeof EstadoDePago];

export function calcularEstadoDePago(
  montoTotal: number,
  pagos: readonly Pago[],
): EstadoDePago {
  const abonado = calcularMontoAbonado(pagos);
  if (abonado <= 0) return EstadoDePago.SinPagos;
  return abonado >= montoTotal
    ? EstadoDePago.PagadoCompleto
    : EstadoDePago.SenaPagada;
}

/** Lo que falta pagar del pedido (nunca negativo). */
export function calcularSaldoPendiente(
  montoTotal: number,
  pagos: readonly Pago[],
): number {
  return Math.max(0, sumarMontos([montoTotal, -calcularMontoAbonado(pagos)]));
}

/** Qué hay que preparar, en una línea: los pisos y el peso de la torta, y las unidades de mesa dulce. */
export function describirPreparacion(pedido: Pedido): string {
  const partes: string[] = [];
  if (pedido.pisos.length > 0) {
    const peso = pedido.pisos.reduce((total, piso) => total + piso.pesoKg, 0);
    const pisos = pedido.pisos.length;
    partes.push(
      `Torta de ${pisos} ${pisos === 1 ? 'piso' : 'pisos'}, ${Math.round(peso * 100) / 100} kg`,
    );
  }
  const unidades = pedido.detalles.reduce((total, d) => total + d.cantidad, 0);
  if (unidades > 0) partes.push(`${unidades} u. de mesa dulce`);
  return partes.join(' · ');
}
