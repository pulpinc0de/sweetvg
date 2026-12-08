import { columnaSinTildes, patronDeBusqueda, sinTildes } from './busqueda';

describe('búsqueda sin tildes', () => {
  it('quita las tildes y las mayúsculas, pero conserva la ñ', () => {
    expect(sinTildes('Azúcar')).toBe('azucar');
    expect(sinTildes('PORCIÓN Rogel')).toBe('porcion rogel');
    expect(sinTildes('Pingüino')).toBe('pinguino');
    expect(sinTildes('Año')).toBe('año');
  });

  it('arma el patrón con comodines y escapa los caracteres especiales', () => {
    expect(patronDeBusqueda('Azúcar')).toBe('%azucar%');
    expect(patronDeBusqueda('50%_')).toBe(String.raw`%50\%\_%`);
  });

  it('aplica la misma transformación a la columna', () => {
    expect(columnaSinTildes('insumo.nombre')).toBe(
      "translate(lower(insumo.nombre), 'áéíóúü', 'aeiouu')",
    );
  });
});
