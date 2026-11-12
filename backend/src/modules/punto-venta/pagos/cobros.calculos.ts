import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { sumarMontos } from '../../../common/utils/dinero';
import { NombreMedioPago } from './entities/medio-pago.entity';

/** Los medios con los que se cobra en el mostrador. La billetera virtual es solo online. */
export const MEDIOS_PRESENCIALES = [
  NombreMedioPago.Efectivo,
  NombreMedioPago.Transferencia,
  NombreMedioPago.QR,
] as const;
export type MedioPresencial = (typeof MEDIOS_PRESENCIALES)[number];

/**
 * El vuelto de un cobro en el mostrador. En efectivo hay que indicar cuánto entregó el cliente y
 * tiene que alcanzar; en transferencia o QR el monto es exacto y no hay vuelto.
 */
export function calcularVuelto(
  monto: number,
  medio: MedioPresencial,
  montoRecibido: number | undefined,
  /** Dónde mostrar el error en el formulario. */
  campo = 'montoRecibido',
): number {
  if (medio !== NombreMedioPago.Efectivo) return 0;
  if (montoRecibido === undefined) {
    throw new ErrorDeCampo(campo, 'Indicá cuánto dinero entregó el cliente.');
  }
  if (montoRecibido < monto) {
    throw new ErrorDeCampo(
      campo,
      'El dinero recibido no alcanza para cubrir el monto a cobrar.',
    );
  }
  return sumarMontos([montoRecibido, -monto]);
}
