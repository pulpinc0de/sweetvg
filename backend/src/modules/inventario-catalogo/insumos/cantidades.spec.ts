import { repartirFEFO, restarCantidades, sumarCantidades } from './cantidades';

describe('cantidades de insumo', () => {
  it('suma y resta sin errores de coma flotante', () => {
    expect(sumarCantidades([0.1, 0.2])).toBe(0.3);
    expect(restarCantidades(1, 0.9)).toBe(0.1);
    expect(sumarCantidades([])).toBe(0);
  });

  describe('repartirFEFO', () => {
    const lotes = [
      { id: 'vence-antes', cantidadRestante: 2 },
      { id: 'vence-despues', cantidadRestante: 5 },
    ];

    it('toma primero del lote que vence antes', () => {
      expect(repartirFEFO(lotes, 1.5)).toEqual([
        { loteId: 'vence-antes', cantidad: 1.5, restante: 0.5 },
      ]);
    });

    it('agota un lote y sigue con el siguiente', () => {
      expect(repartirFEFO(lotes, 3.25)).toEqual([
        { loteId: 'vence-antes', cantidad: 2, restante: 0 },
        { loteId: 'vence-despues', cantidad: 1.25, restante: 3.75 },
      ]);
    });

    it('usa todo el stock si la cantidad es exacta', () => {
      expect(repartirFEFO(lotes, 7)).toHaveLength(2);
    });

    it('devuelve null si no alcanza', () => {
      expect(repartirFEFO(lotes, 7.001)).toBeNull();
    });

    it('saltea los lotes sin saldo', () => {
      expect(
        repartirFEFO([{ id: 'vacio', cantidadRestante: 0 }, ...lotes], 1),
      ).toEqual([{ loteId: 'vence-antes', cantidad: 1, restante: 1 }]);
    });
  });
});
