import { ErrorDeCampo } from '../../../common/errores/excepciones';
import {
  huboCambiosEnElPeriodo,
  margenSobreCosto,
  variacion,
  vigentesEnElPeriodo,
} from './historico.calculos';
import { periodoDe } from './historico-precios.service';

const tramo = (desde: string, hasta: string | null, valor: number) => ({
  fechaDesde: new Date(desde),
  fechaHasta: hasta ? new Date(hasta) : null,
  valor,
});

const historial = [
  tramo('2025-03-01T12:00:00Z', '2026-02-01T12:00:00Z', 100),
  tramo('2026-02-01T12:00:00Z', '2026-06-01T12:00:00Z', 120),
  tramo('2026-06-01T12:00:00Z', null, 150),
];
const inicio = new Date('2026-01-01T03:00:00Z');
const fin = new Date('2026-12-31T23:59:59Z');

describe('Histórico de precios: período', () => {
  it('incluye el valor que ya regía al empezar el período', () => {
    expect(
      vigentesEnElPeriodo(historial, inicio, fin).map((t) => t.valor),
    ).toEqual([100, 120, 150]);
  });

  it('deja afuera lo que terminó antes del período', () => {
    const desde = new Date('2026-03-01T03:00:00Z');
    expect(
      vigentesEnElPeriodo(historial, desde, fin).map((t) => t.valor),
    ).toEqual([120, 150]);
  });

  it('sabe si hubo cambios dentro del período', () => {
    expect(huboCambiosEnElPeriodo(historial, inicio, fin)).toBe(true);
    const sinCambios = [tramo('2025-03-01T12:00:00Z', null, 100)];
    expect(huboCambiosEnElPeriodo(sinCambios, inicio, fin)).toBe(false);
  });

  it('sin fechas toma los últimos 12 meses y valida el orden', () => {
    expect(periodoDe({}, '2026-11-14')).toMatchObject({
      desde: '2025-11-15',
      hasta: '2026-11-14',
    });
    expect(() =>
      periodoDe({ desde: '2026-05-01', hasta: '2026-04-01' }),
    ).toThrow(ErrorDeCampo);
  });
});

describe('Histórico de precios: variación y margen', () => {
  it('compara el primer y el último valor del período', () => {
    expect(variacion([100, 120, 150])).toEqual({
      inicial: 100,
      final: 150,
      diferencia: 50,
      porcentaje: 50,
    });
  });

  it('con un solo valor no hay variación', () => {
    expect(variacion([100])).toBeNull();
    expect(variacion([null, 100])).toBeNull();
  });

  it('el margen es sobre el costo, como en la ficha', () => {
    expect(margenSobreCosto(1000, 1500)).toBe(50);
    expect(margenSobreCosto(null, 1500)).toBeNull();
    expect(margenSobreCosto(0, 1500)).toBeNull();
  });
});
