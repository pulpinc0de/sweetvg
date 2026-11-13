import {
  calcularDescuento,
  calcularSubtotal,
  descuentoDeLaVenta,
} from './ventas.calculos';

describe('cálculos de una venta', () => {
  it('suma cantidad por precio de cada línea sin errores de coma flotante', () => {
    expect(
      calcularSubtotal([
        { cantidad: 3, precioUnitario: 0.1 },
        { cantidad: 2, precioUnitario: 1500.55 },
      ]),
    ).toBe(3001.4);
  });

  it('sin porcentaje no descuenta nada', () => {
    expect(calcularDescuento(10000, null)).toBe(0);
    expect(calcularDescuento(10000, undefined)).toBe(0);
  });

  it('descuenta el porcentaje redondeado al centavo', () => {
    expect(calcularDescuento(10000, 10)).toBe(1000);
    expect(calcularDescuento(999.99, 12.5)).toBe(125);
    expect(calcularDescuento(1234.56, 7.25)).toBe(89.51);
  });

  it('el descuento de una venta es su subtotal menos lo cobrado', () => {
    expect(
      descuentoDeLaVenta({
        montoTotal: 9000,
        detalles: [
          { cantidad: 2, precioUnitario: 2500 },
          { cantidad: 1, precioUnitario: 5000 },
        ],
      }),
    ).toBe(1000);
  });
});
