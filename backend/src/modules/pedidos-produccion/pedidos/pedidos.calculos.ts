import { sumarMontos } from '../../../common/utils/dinero';
import {
  EstadoPago,
  type Pago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import type { Pedido } from './entities/pedido.entity';

const MS_POR_HORA = 3_600_000;

/**
 * Cuánto tiempo, desde que se acredita la seña, se puede cancelar un pedido que todavía no entró
 * en producción: 24 horas (solo torta), 4 días (solo mesa dulce) o 7 días (torta con mesa dulce).
 */
const HORAS_PARA_CANCELAR: Record<TipoPedido, number> = {
  [TipoPedido.Torta]: 24,
  [TipoPedido.MesaDulce]: 4 * 24,
  [TipoPedido.TortaConMesaDulce]: 7 * 24,
};

/** Hasta cuándo se puede cancelar el pedido; nulo mientras no se acreditó la seña. */
export function calcularFechaLimiteCancelacion(
  tipo: TipoPedido,
  fechaAcreditacionSena: Date | null,
): Date | null {
  if (!fechaAcreditacionSena) return null;
  return new Date(
    fechaAcreditacionSena.getTime() + HORAS_PARA_CANCELAR[tipo] * MS_POR_HORA,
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
