import {
  cruzoElMinimo,
  diasEntre,
  semaforoDelStock,
  situacionDelLote,
} from './inventario.calculos';

describe('cálculos del inventario', () => {
  it('cuenta los días entre dos fechas, aun de un mes a otro', () => {
    expect(diasEntre('2026-11-13', '2026-11-13')).toBe(0);
    expect(diasEntre('2026-11-13', '2026-12-01')).toBe(18);
    expect(diasEntre('2026-11-13', '2026-11-10')).toBe(-3);
  });

  describe('situacionDelLote (15 días de alerta)', () => {
    const hoy = '2026-11-13';
    it.each([
      [null, 'Vigente', null],
      ['2026-11-12', 'Vencido', -1],
      ['2026-11-13', 'PorVencer', 0],
      ['2026-11-28', 'PorVencer', 15],
      ['2026-11-29', 'Vigente', 16],
    ])('vence %s → %s', (fecha, situacion, dias) => {
      expect(situacionDelLote(fecha, hoy, 15)).toEqual({
        situacion,
        diasParaVencer: dias,
      });
    });
  });

  describe('semaforoDelStock (mínimo 10)', () => {
    it.each([
      [9.999, 'Rojo'],
      [10, 'Amarillo'],
      [12, 'Amarillo'],
      [12.001, 'Verde'],
    ])('stock %s → %s', (stock, color) => {
      expect(semaforoDelStock(stock, 10)).toBe(color);
    });

    it('sin mínimo no tiene color', () => {
      expect(semaforoDelStock(0, null)).toBe('SinUmbral');
    });
  });

  describe('cruzoElMinimo (mínimo 5)', () => {
    it('avisa cuando el stock baja del mínimo', () => {
      expect(cruzoElMinimo(6, 4, 5)).toBe(true);
      expect(cruzoElMinimo(5, 4.999, 5)).toBe(true);
    });

    it('no vuelve a avisar si ya estaba por debajo', () => {
      expect(cruzoElMinimo(4, 3, 5)).toBe(false);
    });

    it('no avisa si sigue en el mínimo o por encima, ni sin mínimo', () => {
      expect(cruzoElMinimo(8, 5, 5)).toBe(false);
      expect(cruzoElMinimo(8, 0, null)).toBe(false);
    });
  });
});
