import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import type { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { calcularFechaLimiteCancelacion } from './pedidos.calculos';

/** Los datos de un pedido que el personal puede cambiar (lo que hace al precio, nunca). */
export const CampoModificable = {
  FechaRetiro: 'fechaRetiro',
  Tematica: 'tematica',
  Dedicatoria: 'dedicatoria',
  NotasProduccion: 'notasProduccion',
} as const;
export type CampoModificable =
  (typeof CampoModificable)[keyof typeof CampoModificable];

/**
 * Qué se puede cambiar según cómo va el pedido: señado, la fecha de retiro, la temática, la
 * dedicatoria y las notas; en producción, solo la temática y las notas; después, nada.
 */
export function camposModificables(
  estado: NombreEstadoPedido,
): CampoModificable[] {
  if (estado === NombreEstadoPedido.Senado) {
    return Object.values(CampoModificable);
  }
  if (estado === NombreEstadoPedido.EnProduccion) {
    return [CampoModificable.Tematica, CampoModificable.NotasProduccion];
  }
  return [];
}

/** Por qué el pedido ya no se puede modificar, o null si algo todavía se puede cambiar. */
export function motivoParaNoModificar(
  estado: NombreEstadoPedido,
): string | null {
  switch (estado) {
    case NombreEstadoPedido.Senado:
    case NombreEstadoPedido.EnProduccion:
      return null;
    case NombreEstadoPedido.PendienteDeSena:
      return 'El pedido todavía espera la seña: se puede modificar cuando esté señado.';
    case NombreEstadoPedido.ListoParaEntrega:
      return 'El pedido ya está listo para retirar: no se puede modificar.';
    case NombreEstadoPedido.Entregado:
      return 'El pedido ya fue entregado.';
    default:
      return 'El pedido está cancelado.';
  }
}

/**
 * Por qué el personal no puede cancelar el pedido, o null si puede. Solo se cancela un pedido
 * señado, que todavía no entró en producción y dentro del plazo desde que se acreditó la seña.
 */
export function motivoParaNoCancelar(
  pedido: {
    estado: NombreEstadoPedido;
    tipoPedido: TipoPedido;
    fechaAcreditacionSena: Date | null;
  },
  ahora: Date,
): string | null {
  switch (pedido.estado) {
    case NombreEstadoPedido.Senado: {
      const limite = calcularFechaLimiteCancelacion(
        pedido.tipoPedido,
        pedido.fechaAcreditacionSena,
      );
      return limite && ahora < limite
        ? null
        : 'El plazo para cancelar este pedido ha vencido. La seña no puede ser devuelta y el pedido no puede cancelarse desde el sistema. Para gestiones excepcionales comuníquese con el administrador.';
    }
    case NombreEstadoPedido.PendienteDeSena:
      return 'El pedido todavía espera la seña: si no se paga a tiempo, se cancela solo.';
    case NombreEstadoPedido.EnProduccion:
    case NombreEstadoPedido.ListoParaEntrega:
      return 'Este pedido ya se encuentra en producción y no puede cancelarse.';
    case NombreEstadoPedido.Entregado:
      return 'El pedido ya fue entregado.';
    default:
      return 'El pedido ya está cancelado.';
  }
}

/** El paso siguiente del pedido en la cocina y el texto del botón que lo hace. */
export interface SiguienteEstado {
  estado: NombreEstadoPedido;
  accion: string;
}

/**
 * Los avances son de a uno y en orden: Señado → En producción → Listo para entrega → Entregado.
 * Null si el pedido no avanza (todavía espera la seña, o ya terminó).
 */
export function siguienteEstado(
  estado: NombreEstadoPedido,
): SiguienteEstado | null {
  switch (estado) {
    case NombreEstadoPedido.Senado:
      return {
        estado: NombreEstadoPedido.EnProduccion,
        accion: 'Iniciar producción',
      };
    case NombreEstadoPedido.EnProduccion:
      return {
        estado: NombreEstadoPedido.ListoParaEntrega,
        accion: 'Marcar como listo',
      };
    case NombreEstadoPedido.ListoParaEntrega:
      return {
        estado: NombreEstadoPedido.Entregado,
        accion: 'Confirmar entrega',
      };
    default:
      return null;
  }
}

/** Por qué el pedido no puede avanzar de estado (cuando `siguienteEstado` es null). */
export function motivoParaNoAvanzar(estado: NombreEstadoPedido): string {
  switch (estado) {
    case NombreEstadoPedido.PendienteDeSena:
      return 'El pedido todavía espera la seña: no se puede iniciar la producción hasta que se acredite.';
    case NombreEstadoPedido.Entregado:
      return 'El pedido ya fue entregado.';
    default:
      return 'El pedido está cancelado.';
  }
}
