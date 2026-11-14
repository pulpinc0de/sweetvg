import { redondearPrecio } from './actualizacion-precios.service';

describe('redondearPrecio', () => {
  it('redondea al múltiplo configurado más cercano', () => {
    expect(redondearPrecio(24_640, 100)).toBe(24_600);
    expect(redondearPrecio(24_660, 100)).toBe(24_700);
    expect(redondearPrecio(3_520, 50)).toBe(3_500);
  });

  it('sin redondeo deja los centavos', () => {
    expect(redondearPrecio(1234.567, 0)).toBe(1234.57);
  });
});
