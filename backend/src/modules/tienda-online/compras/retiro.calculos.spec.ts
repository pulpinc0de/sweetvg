import {
  diaDeLaSemana,
  instanteLocal,
  sumarDias,
} from '../../../common/utils/fechas';
import { calcularDiasDeRetiro, DIAS_A_OFRECER } from './retiro.calculos';

// Lunes a viernes de 08:00 a 12:00 y de 16:00 a 20:00; sábados de 08:00 a 12:00.
const HORARIO = [
  ...[1, 2, 3, 4, 5].flatMap((diaSemana) => [
    { diaSemana, horaDesde: '08:00:00', horaHasta: '12:00:00' },
    { diaSemana, horaDesde: '16:00:00', horaHasta: '20:00:00' },
  ]),
  { diaSemana: 6, horaDesde: '08:00:00', horaHasta: '12:00:00' },
];

// Lunes 2 de noviembre de 2026, 06:00 (antes de abrir).
const LUNES_TEMPRANO = instanteLocal('2026-11-02', '06:00');

describe('fechas auxiliares', () => {
  it('calcula el día de la semana (1 = lunes … 7 = domingo)', () => {
    expect(diaDeLaSemana('2026-11-02')).toBe(1);
    expect(diaDeLaSemana('2026-11-07')).toBe(6);
    expect(diaDeLaSemana('2026-11-08')).toBe(7);
  });

  it('suma días cruzando el fin de mes y de año', () => {
    expect(sumarDias('2026-11-30', 1)).toBe('2026-12-01');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-11-02', -2)).toBe('2026-10-31');
  });

  it('interpreta la hora como hora de Argentina (UTC-3)', () => {
    expect(instanteLocal('2026-11-02', '08:30').toISOString()).toBe(
      '2026-11-02T11:30:00.000Z',
    );
  });
});

describe('calcularDiasDeRetiro', () => {
  it('ofrece horas cada 5 minutos dentro de cada tramo, hasta 5 minutos antes de cerrar', () => {
    const [lunes] = calcularDiasDeRetiro(HORARIO, [], LUNES_TEMPRANO);

    expect(lunes.fecha).toBe('2026-11-02');
    // Cuatro horas a la mañana y cuatro a la tarde, doce horarios por hora.
    expect(lunes.horas).toHaveLength(96);
    expect(lunes.horas.slice(0, 3)).toEqual(['08:00', '08:05', '08:10']);
    expect(lunes.horas[47]).toBe('11:55');
    expect(lunes.horas[48]).toBe('16:00');
    expect(lunes.horas.at(-1)).toBe('19:55');
    // Nada en el horario de mediodía ni después de cerrar.
    expect(lunes.horas).not.toContain('12:00');
    expect(lunes.horas).not.toContain('14:00');
    expect(lunes.horas).not.toContain('20:00');
  });

  it('los sábados solo hay mañana y los domingos no se atiende', () => {
    const dias = calcularDiasDeRetiro(HORARIO, [], LUNES_TEMPRANO);

    const sabado = dias.find((d) => d.fecha === '2026-11-07');
    expect(sabado?.horas[0]).toBe('08:00');
    expect(sabado?.horas.at(-1)).toBe('11:55');
    expect(dias.find((d) => d.fecha === '2026-11-08')).toBeUndefined();
  });

  it('hoy solo quedan las horas que todavía no pasaron', () => {
    const [hoy] = calcularDiasDeRetiro(
      HORARIO,
      [],
      instanteLocal('2026-11-02', '10:15'),
    );

    expect(hoy.horas[0]).toBe('10:20');
    expect(hoy.horas).not.toContain('10:15');
    expect(hoy.horas).toContain('16:00');
    // Las que ya pasaron se informan aparte, para mostrarlas bloqueadas.
    expect(hoy.horasPasadas).toHaveLength(28);
    expect(hoy.horasPasadas.at(-1)).toBe('10:15');
  });

  it('los días que no son hoy no tienen horas pasadas', () => {
    const dias = calcularDiasDeRetiro(
      HORARIO,
      [],
      instanteLocal('2026-11-02', '10:15'),
    );
    expect(dias.slice(1).every((d) => d.horasPasadas.length === 0)).toBe(true);
  });

  it('una hora que justo es la de ahora ya no se ofrece', () => {
    const [hoy] = calcularDiasDeRetiro(
      HORARIO,
      [],
      instanteLocal('2026-11-02', '10:00'),
    );
    expect(hoy.horas).not.toContain('10:00');
    expect(hoy.horas[0]).toBe('10:05');
  });

  it('si ya cerró por hoy, hoy figura sin horas disponibles y el primer día con lugar es otro', () => {
    const dias = calcularDiasDeRetiro(
      HORARIO,
      [],
      instanteLocal('2026-11-02', '21:00'),
    );

    expect(dias[0]).toMatchObject({ fecha: '2026-11-02', horas: [] });
    expect(dias[0].horasPasadas).toHaveLength(96);
    expect(dias.find((d) => d.horas.length > 0)?.fecha).toBe('2026-11-03');
  });

  it('un día en que no se atiende no figura, aunque sea hoy', () => {
    const dias = calcularDiasDeRetiro(
      HORARIO,
      [],
      instanteLocal('2026-11-08', '10:00'),
    );
    expect(dias.find((d) => d.fecha === '2026-11-08')).toBeUndefined();
  });

  it('no ofrece los días de un período no laborable (incluyendo ambos extremos)', () => {
    const dias = calcularDiasDeRetiro(
      HORARIO,
      [{ fechaDesde: '2026-11-03', fechaHasta: '2026-11-05' }],
      LUNES_TEMPRANO,
    );

    const fechas = dias.map((d) => d.fecha);
    expect(fechas).toContain('2026-11-02');
    expect(fechas).not.toContain('2026-11-03');
    expect(fechas).not.toContain('2026-11-04');
    expect(fechas).not.toContain('2026-11-05');
    expect(fechas).toContain('2026-11-06');
  });

  it('mira solo los próximos días', () => {
    const dias = calcularDiasDeRetiro(HORARIO, [], LUNES_TEMPRANO);

    // 14 días corridos desde el lunes, sin los dos domingos: 12 días con atención.
    expect(dias).toHaveLength(DIAS_A_OFRECER - 2);
    expect(dias.at(-1)?.fecha).toBe('2026-11-14');
  });

  it('sin horarios cargados no ofrece nada', () => {
    expect(calcularDiasDeRetiro([], [], LUNES_TEMPRANO)).toEqual([]);
  });

  describe('con anticipación mínima', () => {
    it('empieza recién después de los días de anticipación', () => {
      // Lunes 2 + 4 días corridos = viernes 6.
      const dias = calcularDiasDeRetiro(HORARIO, [], LUNES_TEMPRANO, {
        anticipacionDias: 4,
        cantidadDeDias: 5,
      });

      expect(dias.map((d) => d.fecha)).toEqual([
        '2026-11-06',
        '2026-11-07',
        // El domingo 8 no se atiende.
        '2026-11-09',
        '2026-11-10',
      ]);
    });

    it('si el primer día posible no se atiende, la lista empieza en el primer día hábil siguiente', () => {
      // Lunes 2 + 6 días corridos = domingo 8.
      const dias = calcularDiasDeRetiro(HORARIO, [], LUNES_TEMPRANO, {
        anticipacionDias: 6,
        cantidadDeDias: 3,
      });

      expect(dias[0].fecha).toBe('2026-11-09');
    });

    it('si el primer día posible es no laborable, avanza al primer día hábil', () => {
      const dias = calcularDiasDeRetiro(
        HORARIO,
        [{ fechaDesde: '2026-11-06', fechaHasta: '2026-11-09' }],
        LUNES_TEMPRANO,
        { anticipacionDias: 4, cantidadDeDias: 6 },
      );

      expect(dias[0].fecha).toBe('2026-11-10');
    });

    it('un día que no es hoy no tiene horas pasadas', () => {
      const dias = calcularDiasDeRetiro(HORARIO, [], LUNES_TEMPRANO, {
        anticipacionDias: 4,
      });

      expect(dias.every((d) => d.horasPasadas.length === 0)).toBe(true);
    });
  });
});
