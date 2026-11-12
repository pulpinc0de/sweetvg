import { ErrorDeCampo } from '../../../common/errores/excepciones';
import { calcularVuelto } from './cobros.calculos';

describe('calcularVuelto', () => {
  it('en efectivo devuelve la diferencia con lo recibido', () => {
    expect(calcularVuelto(15500.5, 'Efectivo', 20000)).toBe(4499.5);
  });

  it('con el monto justo no hay vuelto', () => {
    expect(calcularVuelto(20000, 'Efectivo', 20000)).toBe(0);
  });

  it('en efectivo exige saber cuánto entregó el cliente', () => {
    expect(() => calcularVuelto(20000, 'Efectivo', undefined)).toThrow(
      ErrorDeCampo,
    );
  });

  it('si lo recibido no alcanza, lo marca en el campo indicado', () => {
    try {
      calcularVuelto(20000, 'Efectivo', 19999, 'cobro.montoRecibido');
      fail('tenía que rechazarlo');
    } catch (error) {
      expect(error).toMatchObject({ campo: 'cobro.montoRecibido' });
    }
  });

  it('por transferencia o QR no hay vuelto ni hace falta lo recibido', () => {
    expect(calcularVuelto(20000, 'Transferencia', undefined)).toBe(0);
    expect(calcularVuelto(20000, 'QR', undefined)).toBe(0);
  });
});
