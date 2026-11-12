import {
  EstadoPago,
  TipoPago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import { CanalOrigenPedido } from './entities/pedido.entity';
import { EstadoDePago } from './pedidos.calculos';

/** Cómo se le muestra a una persona cada estado del pedido. */
export const ETIQUETAS_ESTADO_PEDIDO: Record<NombreEstadoPedido, string> = {
  [NombreEstadoPedido.PendienteDeSena]: 'Pendiente de seña',
  [NombreEstadoPedido.Senado]: 'Señado',
  [NombreEstadoPedido.EnProduccion]: 'En producción',
  [NombreEstadoPedido.ListoParaEntrega]: 'Listo para retirar',
  [NombreEstadoPedido.Entregado]: 'Entregado',
  [NombreEstadoPedido.Cancelado]: 'Cancelado',
};

/** Los pedidos que muestra la Agenda de Pedidos: ya señados y todavía no entregados. */
export const ESTADOS_DE_LA_AGENDA = [
  NombreEstadoPedido.Senado,
  NombreEstadoPedido.EnProduccion,
  NombreEstadoPedido.ListoParaEntrega,
] as const;
export type EstadoDeLaAgenda = (typeof ESTADOS_DE_LA_AGENDA)[number];

export const ETIQUETAS_CANAL: Record<CanalOrigenPedido, string> = {
  [CanalOrigenPedido.Online]: 'Tienda online',
  [CanalOrigenPedido.Presencial]: 'En el local',
};

export const ETIQUETAS_ESTADO_DE_PAGO: Record<EstadoDePago, string> = {
  [EstadoDePago.SinPagos]: 'Sin pagos registrados',
  [EstadoDePago.SenaPagada]: 'Seña pagada',
  [EstadoDePago.PagadoCompleto]: 'Pagado completo',
};

export const ETIQUETAS_TIPO_PAGO: Record<TipoPago, string> = {
  [TipoPago.Sena]: 'Seña',
  [TipoPago.Saldo]: 'Saldo',
  [TipoPago.Total]: 'Total',
};

export const ETIQUETAS_ESTADO_PAGO: Record<EstadoPago, string> = {
  [EstadoPago.PendienteConfirmacion]: 'Esperando confirmación',
  [EstadoPago.Completado]: 'Acreditado',
  [EstadoPago.Rechazado]: 'Rechazado',
};
