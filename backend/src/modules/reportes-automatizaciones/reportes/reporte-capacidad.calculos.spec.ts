import {
  indicadorDeCapacidad,
  semanaDe,
  SIN_CAPACIDAD_CONFIGURADA,
} from './reporte-capacidad.calculos';

describe('Reporte de capacidad: semana', () => {
  it('toma de lunes a domingo la semana en que cae el día', () => {
    // 14/11/2026 es sábado.
    expect(semanaDe('2026-11-14')).toEqual({
      desde: '2026-11-09',
      hasta: '2026-11-15',
    });
  });

  it('un domingo pertenece a la semana que empezó el lunes anterior', () => {
    expect(semanaDe('2026-11-15').desde).toBe('2026-11-09');
  });

  it('un lunes empieza su propia semana', () => {
    expect(semanaDe('2026-11-16')).toEqual({
      desde: '2026-11-16',
      hasta: '2026-11-22',
    });
  });
});

describe('Reporte de capacidad: indicador', () => {
  it('por debajo del umbral de alerta está normal', () => {
    expect(indicadorDeCapacidad(7, 10, 80)).toMatchObject({
      porcentaje: 70,
      nivel: 'Normal',
    });
  });

  it('al llegar al umbral de alerta se pone en amarillo', () => {
    expect(indicadorDeCapacidad(8, 10, 80).nivel).toBe('Alerta');
  });

  it('justo en el 100 % sigue en amarillo; al superarlo, en rojo', () => {
    expect(indicadorDeCapacidad(10, 10, 80).nivel).toBe('Alerta');
    expect(indicadorDeCapacidad(11, 10, 80)).toMatchObject({
      porcentaje: 110,
      nivel: 'Excedida',
    });
  });

  it('redondea la ocupación a un decimal', () => {
    expect(indicadorDeCapacidad(1, 3, 80).porcentaje).toBe(33.3);
  });

  it('sin capacidad configurada no calcula el porcentaje', () => {
    expect(indicadorDeCapacidad(4, null, 80)).toMatchObject({
      pedidos: 4,
      porcentaje: null,
      nivel: 'NoConfigurada',
      mensaje: SIN_CAPACIDAD_CONFIGURADA,
    });
    expect(indicadorDeCapacidad(4, 0, 80).nivel).toBe('NoConfigurada');
  });
});
