import type { PeriodoDeCosto } from '../../inventario-catalogo/precios/precios.service';
import {
  calcularRentabilidad,
  costoCambioEnElPeriodo,
  costoEnElMomento,
  type RenglonRentable,
  rentabilidadDeTortas,
  resumenDelPeriodo,
  sumarRentabilidad,
} from './reporte-rentabilidad.calculos';

const inicio = new Date('2026-11-01T03:00:00Z');
const fin = new Date('2026-12-01T02:59:59Z');

const tramo = (
  costoTotal: number | null,
  desde: string,
  hasta: string | null = null,
): PeriodoDeCosto => ({
  costoTotal,
  fechaDesde: new Date(desde),
  fechaHasta: hasta ? new Date(hasta) : null,
});

const renglon = (cambios: Partial<RenglonRentable>): RenglonRentable => ({
  momento: new Date('2026-11-10T15:00:00Z'),
  modalidadId: 'm-porcion',
  presentacion: 'Porción',
  productoId: 'p-choco',
  producto: 'Chocotorta',
  categoriaId: 'c-tortas',
  categoria: 'Tortas',
  cantidad: 1,
  ingresos: 1000,
  ...cambios,
});

describe('Rentabilidad: costo según el historial', () => {
  const historial = [
    tramo(400, '2026-01-01T03:00:00Z', '2026-11-15T15:00:00Z'),
    tramo(500, '2026-11-15T15:00:00Z'),
  ];

  it('toma el costo vigente en el momento de la venta', () => {
    expect(costoEnElMomento(historial, new Date('2026-11-10T12:00:00Z'))).toBe(
      400,
    );
    expect(costoEnElMomento(historial, new Date('2026-11-20T12:00:00Z'))).toBe(
      500,
    );
  });

  it('en el instante del cambio ya rige el costo nuevo', () => {
    expect(costoEnElMomento(historial, new Date('2026-11-15T15:00:00Z'))).toBe(
      500,
    );
  });

  it('antes del primer registro no hay costo', () => {
    expect(
      costoEnElMomento(historial, new Date('2025-12-31T12:00:00Z')),
    ).toBeNull();
    expect(costoEnElMomento(undefined, new Date())).toBeNull();
  });

  it('avisa si el costo cambió dentro del período', () => {
    expect(costoCambioEnElPeriodo(historial, inicio, fin)).toBe(true);
    expect(
      costoCambioEnElPeriodo([tramo(400, '2026-01-01T03:00:00Z')], inicio, fin),
    ).toBe(false);
  });
});

describe('Rentabilidad: sumas y margen sobre ventas', () => {
  it('margen = ganancia / ingresos, con un decimal', () => {
    expect(
      sumarRentabilidad([{ cantidad: 3, ingresos: 1500, costo: 1000 }]),
    ).toMatchObject({
      unidades: 3,
      ingresos: 1500,
      costo: 1000,
      ganancia: 500,
      margen: 33.3,
    });
  });

  it('lo que no tiene costo cuenta en los ingresos pero no en el margen', () => {
    expect(
      sumarRentabilidad([
        { cantidad: 1, ingresos: 1000, costo: 600 },
        { cantidad: 1, ingresos: 800, costo: null },
      ]),
    ).toMatchObject({
      ingresos: 1800,
      ingresosSinCosto: 800,
      costo: 600,
      ganancia: 400,
      margen: 40,
    });
  });

  it('sin ningún costo, no hay ganancia ni margen', () => {
    expect(
      sumarRentabilidad([{ cantidad: 2, ingresos: 900, costo: null }]),
    ).toMatchObject({
      ingresos: 900,
      costo: null,
      ganancia: null,
      margen: null,
    });
  });

  it('un margen negativo se informa tal cual', () => {
    expect(
      sumarRentabilidad([{ cantidad: 1, ingresos: 800, costo: 1000 }]).margen,
    ).toBe(-25);
  });
});

describe('Rentabilidad: tablas por producto y por categoría', () => {
  const historial = new Map([
    ['m-porcion', [tramo(400, '2026-01-01T03:00:00Z')]],
    ['m-entera', [tramo(4000, '2026-01-01T03:00:00Z')]],
    ['m-alfajor', [tramo(450, '2026-01-01T03:00:00Z')]],
  ]);

  it('agrupa por presentación, producto y categoría, de mayor a menor margen', () => {
    const { productos, categorias, total } = calcularRentabilidad(
      [
        renglon({ cantidad: 2, ingresos: 2000 }),
        renglon({
          modalidadId: 'm-entera',
          presentacion: 'Entera',
          ingresos: 10000,
        }),
        renglon({
          modalidadId: 'm-alfajor',
          presentacion: 'Unidad',
          productoId: 'p-alfajor',
          producto: 'Alfajor',
          categoriaId: 'c-galletitas',
          categoria: 'Galletitas',
          cantidad: 1,
          ingresos: 500,
        }),
      ],
      historial,
      inicio,
      fin,
    );

    expect(productos.map((p) => [p.nombre, p.margen])).toEqual([
      ['Chocotorta', 60],
      ['Alfajor', 10],
    ]);
    expect(
      productos[0].presentaciones.map((p) => [p.nombre, p.costo, p.margen]),
    ).toEqual([
      ['Entera', 4000, 60],
      ['Porción', 800, 60],
    ]);
    expect(categorias.map((c) => [c.nombre, c.productos, c.ganancia])).toEqual([
      ['Tortas', 1, 7200],
      ['Galletitas', 1, 50],
    ]);
    expect(total).toMatchObject({
      ingresos: 12500,
      costo: 5250,
      ganancia: 7250,
      margen: 58,
    });
  });

  it('una presentación sin costo registrado va al final, con sus ingresos y sin margen', () => {
    const { productos } = calcularRentabilidad(
      [
        renglon({ ingresos: 1000 }),
        renglon({
          modalidadId: 'm-nueva',
          presentacion: 'Caja',
          ingresos: 3000,
        }),
      ],
      historial,
      inicio,
      fin,
    );

    expect(
      productos[0].presentaciones.map((p) => [p.nombre, p.costo, p.margen]),
    ).toEqual([
      ['Porción', 400, 60],
      ['Caja', null, null],
    ]);
    expect(productos[0]).toMatchObject({
      ingresos: 4000,
      ingresosSinCosto: 3000,
      margen: 60,
    });
  });
});

describe('Rentabilidad: tortas personalizadas y resumen', () => {
  it('las tortas se suman con su estimación como costo', () => {
    expect(
      rentabilidadDeTortas([
        { ingresos: 30000, costo: 12000 },
        { ingresos: 20000, costo: null },
      ]),
    ).toMatchObject({
      unidades: 2,
      ingresos: 50000,
      ingresosSinCosto: 20000,
      costo: 12000,
      margen: 60,
    });
  });

  it('el resumen junta productos y tortas', () => {
    const productos = sumarRentabilidad([
      { cantidad: 2, ingresos: 2000, costo: 1000 },
    ]);
    const tortas = rentabilidadDeTortas([{ ingresos: 3000, costo: 1000 }]);
    expect(resumenDelPeriodo(productos, tortas)).toMatchObject({
      unidades: 3,
      ingresos: 5000,
      costo: 2000,
      ganancia: 3000,
      margen: 60,
    });
    expect(resumenDelPeriodo(productos, null).ingresos).toBe(2000);
  });
});
