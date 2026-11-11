import { multiplicarMonto, sumarMontos } from './dinero';

describe('dinero', () => {
  it('multiplica sin arrastrar errores de coma flotante', () => {
    expect(0.1 * 3).not.toBe(0.3); // el problema que se evita
    expect(multiplicarMonto(0.1, 3)).toBe(0.3);
    expect(multiplicarMonto(3200, 4)).toBe(12800);
    expect(multiplicarMonto(1250.5, 3)).toBe(3751.5);
  });

  it('suma en centavos', () => {
    expect(sumarMontos([0.1, 0.2])).toBe(0.3);
    expect(sumarMontos([17000, 3200.5])).toBe(20200.5);
    expect(sumarMontos([])).toBe(0);
  });
});
