import { factorDeConversion, unidadesCompatibles } from './conversiones';

describe('conversiones de unidades', () => {
  it('convierte entre equivalentes', () => {
    expect(factorDeConversion('g', 'kg')).toBe(0.001);
    expect(factorDeConversion('kg', 'g')).toBe(1000);
    expect(factorDeConversion('ml', 'l')).toBe(0.001);
    expect(factorDeConversion('u', 'u')).toBe(1);
  });

  it('no convierte unidades que no son equivalentes', () => {
    expect(factorDeConversion('g', 'l')).toBeNull();
    expect(factorDeConversion('u', 'kg')).toBeNull();
  });

  it('lista las unidades en las que se puede cargar cada insumo', () => {
    expect(unidadesCompatibles('kg')).toEqual(['kg', 'g']);
    expect(unidadesCompatibles('u')).toEqual(['u']);
  });
});
