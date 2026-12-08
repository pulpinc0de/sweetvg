import { TipoPago } from '../pagos/entities/pago.entity';
import { consolidar } from './cierre-caja.calculos';

describe('consolidar el cierre de caja', () => {
  it('sin cobros, todo en cero y sin conceptos', () => {
    expect(consolidar([])).toEqual({
      totalEfectivo: 0,
      totalTransferencia: 0,
      totalQR: 0,
      totalGeneral: 0,
      conceptos: [],
    });
  });

  it('suma por medio de pago y por concepto', () => {
    const resultado = consolidar([
      { monto: 1000.1, medio: 'Efectivo', tipo: TipoPago.Total, esVenta: true },
      { monto: 2000.2, medio: 'Efectivo', tipo: TipoPago.Total, esVenta: true },
      {
        monto: 5000,
        medio: 'Transferencia',
        tipo: TipoPago.Sena,
        esVenta: false,
      },
      { monto: 3000, medio: 'QR', tipo: TipoPago.Saldo, esVenta: false },
    ]);
    expect(resultado.totalEfectivo).toBe(3000.3);
    expect(resultado.totalTransferencia).toBe(5000);
    expect(resultado.totalQR).toBe(3000);
    expect(resultado.totalGeneral).toBe(11000.3);
    expect(resultado.conceptos).toEqual([
      { nombre: 'Ventas de vidriera', cantidad: 2, monto: 3000.3 },
      { nombre: 'Señas de pedidos', cantidad: 1, monto: 5000 },
      { nombre: 'Saldos de pedidos', cantidad: 1, monto: 3000 },
    ]);
  });
});
