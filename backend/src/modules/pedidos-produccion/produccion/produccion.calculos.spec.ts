import {
  calcularDiasDeProduccion,
  calcularInicioSugerido,
  esDiaLaborable,
  type CalendarioLaborable,
} from './produccion.calculos';

/** Lunes a sábado, sin períodos no laborables. */
const lunesASabado: CalendarioLaborable = {
  diasDeAtencion: new Set([1, 2, 3, 4, 5, 6]),
  periodosNoLaborables: [],
};

describe('calcularDiasDeProduccion', () => {
  it('reparte las horas en jornadas y redondea hacia arriba', () => {
    expect(calcularDiasDeProduccion(16, 8)).toBe(2);
    expect(calcularDiasDeProduccion(17, 8)).toBe(3);
    expect(calcularDiasDeProduccion(8, 8)).toBe(1);
  });

  it('un error de coma flotante no suma un día de más', () => {
    expect(calcularDiasDeProduccion(8.0000000001, 8)).toBe(1);
  });

  it('nunca es menos de un día', () => {
    expect(calcularDiasDeProduccion(1.5, 8)).toBe(1);
    expect(calcularDiasDeProduccion(0, 8)).toBe(1);
  });

  it('con un valor de horas por día inválido, cuenta un día', () => {
    expect(calcularDiasDeProduccion(20, 0)).toBe(1);
  });
});

describe('esDiaLaborable', () => {
  it('el domingo no se trabaja', () => {
    expect(esDiaLaborable('2026-11-15', lunesASabado)).toBe(false);
  });

  it('el sábado sí', () => {
    expect(esDiaLaborable('2026-11-14', lunesASabado)).toBe(true);
  });

  it('un período no laborable incluye ambos extremos', () => {
    const calendario: CalendarioLaborable = {
      ...lunesASabado,
      periodosNoLaborables: [
        { fechaDesde: '2026-11-17', fechaHasta: '2026-11-18' },
      ],
    };
    expect(esDiaLaborable('2026-11-16', calendario)).toBe(true);
    expect(esDiaLaborable('2026-11-17', calendario)).toBe(false);
    expect(esDiaLaborable('2026-11-18', calendario)).toBe(false);
    expect(esDiaLaborable('2026-11-19', calendario)).toBe(true);
  });
});

describe('calcularInicioSugerido', () => {
  it('cuenta los días laborables anteriores al retiro', () => {
    // Retiro el sábado 14: viernes 13 y jueves 12.
    expect(calcularInicioSugerido('2026-11-14', 2, lunesASabado)).toBe(
      '2026-11-12',
    );
  });

  it('salta los domingos', () => {
    // Retiro el lunes 16: sábado 14 y viernes 13 (el domingo 15 no cuenta).
    expect(calcularInicioSugerido('2026-11-16', 2, lunesASabado)).toBe(
      '2026-11-13',
    );
  });

  it('salta los períodos no laborables', () => {
    const calendario: CalendarioLaborable = {
      ...lunesASabado,
      periodosNoLaborables: [
        { fechaDesde: '2026-11-12', fechaHasta: '2026-11-13' },
      ],
    };
    // Retiro el sábado 14: no cuentan el 13 ni el 12; sí el 11 y el 10.
    expect(calcularInicioSugerido('2026-11-14', 2, calendario)).toBe(
      '2026-11-10',
    );
  });

  it('un día de producción empieza el día laborable anterior al retiro', () => {
    expect(calcularInicioSugerido('2026-11-17', 1, lunesASabado)).toBe(
      '2026-11-16',
    );
  });

  it('sin ningún día laborable no se queda en un ciclo', () => {
    const nunca: CalendarioLaborable = {
      diasDeAtencion: new Set(),
      periodosNoLaborables: [],
    };
    expect(() => calcularInicioSugerido('2026-11-14', 2, nunca)).not.toThrow();
  });
});
