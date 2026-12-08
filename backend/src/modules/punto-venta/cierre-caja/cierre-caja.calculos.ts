import { sumarMontos } from '../../../common/utils/dinero';
import { NombreMedioPago } from '../pagos/entities/medio-pago.entity';
import { TipoPago } from '../pagos/entities/pago.entity';

/** Un cobro del mostrador, reducido a lo que importa para el cierre. */
export interface CobroDeCaja {
  monto: number;
  medio: string;
  tipo: TipoPago;
  /** El cobro es de una venta de vidriera (y no de la seña o el saldo de un pedido). */
  esVenta: boolean;
}

export interface Consolidado {
  totalEfectivo: number;
  totalTransferencia: number;
  totalQR: number;
  totalGeneral: number;
  conceptos: { nombre: string; cantidad: number; monto: number }[];
}

const CONCEPTOS = [
  'Ventas de vidriera',
  'Señas de pedidos',
  'Saldos de pedidos',
];

function concepto(cobro: CobroDeCaja): string {
  if (cobro.esVenta) return CONCEPTOS[0];
  return cobro.tipo === TipoPago.Sena ? CONCEPTOS[1] : CONCEPTOS[2];
}

/** Suma los cobros por medio de pago y por concepto. Los conceptos sin cobros no se muestran. */
export function consolidar(cobros: CobroDeCaja[]): Consolidado {
  const delMedio = (medio: string) =>
    sumarMontos(cobros.filter((c) => c.medio === medio).map((c) => c.monto));
  const totalEfectivo = delMedio(NombreMedioPago.Efectivo);
  const totalTransferencia = delMedio(NombreMedioPago.Transferencia);
  const totalQR = delMedio(NombreMedioPago.QR);
  return {
    totalEfectivo,
    totalTransferencia,
    totalQR,
    totalGeneral: sumarMontos([totalEfectivo, totalTransferencia, totalQR]),
    conceptos: CONCEPTOS.map((nombre) => {
      const delConcepto = cobros.filter((c) => concepto(c) === nombre);
      return {
        nombre,
        cantidad: delConcepto.length,
        monto: sumarMontos(delConcepto.map((c) => c.monto)),
      };
    }).filter((c) => c.cantidad > 0),
  };
}
