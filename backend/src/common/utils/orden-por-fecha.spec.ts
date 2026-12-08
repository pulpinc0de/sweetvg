import { compararFechas } from './orden-por-fecha';

describe('compararFechas', () => {
  const enero = new Date('2026-01-10T12:00:00Z');
  const marzo = new Date('2026-03-10T12:00:00Z');

  it('por defecto pone primero lo más reciente, como una pila', () => {
    expect([enero, marzo].sort((a, b) => compararFechas(a, b))).toEqual([
      marzo,
      enero,
    ]);
  });

  it('con "antiguo" pone primero lo más antiguo', () => {
    expect(
      [marzo, enero].sort((a, b) => compararFechas(a, b, 'antiguo')),
    ).toEqual([enero, marzo]);
  });

  it('lo que no tiene fecha va siempre al final', () => {
    for (const sentido of ['reciente', 'antiguo'] as const) {
      expect(
        [null, enero, marzo].sort((a, b) => compararFechas(a, b, sentido)),
      ).toEqual(
        sentido === 'reciente' ? [marzo, enero, null] : [enero, marzo, null],
      );
    }
  });
});
