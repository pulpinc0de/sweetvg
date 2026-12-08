import { ReporteRentabilidadService } from './reporte-rentabilidad.service';

const mediodia = (fecha: string) => new Date(`${fecha}T12:00:00-03:00`);

const venta = (fecha: string, monto: number, modalidad = 'm1') => ({
  canalOrigen: 'Presencial',
  fechaHora: mediodia(fecha),
  montoTotal: monto,
  detalles: [
    {
      cantidad: 1,
      precioUnitario: monto,
      modalidad: { id: modalidad, nombre: 'Entera' },
      producto: {
        id: 'p1',
        nombre: 'Lemon pie',
        categoria: { id: 'c1', nombre: 'Tartas' },
      },
    },
  ],
});

describe('Ganancia mes a mes', () => {
  const armar = (
    ventas: object[],
    compras: object[],
    entregados: object[] = [],
    insumos: [string, number][] = [],
  ) =>
    new ReporteRentabilidadService(
      { paraReporte: jest.fn().mockResolvedValue(ventas) } as never,
      { entregadosEntre: jest.fn().mockResolvedValue(entregados) } as never,
      {} as never,
      {
        historialDePresentaciones: jest.fn().mockResolvedValue(
          new Map([
            [
              'm1',
              [
                {
                  fechaDesde: mediodia('2026-01-01'),
                  fechaHasta: null,
                  costoTotal: 600,
                },
              ],
            ],
          ]),
        ),
      } as never,
      {} as never,
      {} as never,
      { comprasEntre: jest.fn().mockResolvedValue(compras) } as never,
      {
        costoDeInsumosDeTortas: jest.fn().mockResolvedValue(new Map(insumos)),
      } as never,
    );

  const torta = {
    id: 't1',
    montoTotal: 10000,
    cubierta: 'Crema',
    pisos: [{ pesoKg: 2, sabor: 'Vainilla', relleno: 'Dulce de leche' }],
    detalles: [],
    cambios: [
      { estado: { nombre: 'Entregado' }, fechaHora: mediodia('2026-12-03') },
    ],
    estimacion: {
      montoFijoCubiertaAplicado: 1000,
      horasManoObra: 1,
      valorHoraAplicado: 4000,
    },
  };

  it('separa cada mes y suma el total, con las compras de insumos aparte', async () => {
    const servicio = armar(
      [venta('2026-11-10', 1000), venta('2026-12-02', 2000)],
      [{ fechaIngreso: mediodia('2026-11-05'), monto: 5000 }],
    );

    const evolucion = await servicio.evolucionMensual(3, '2026-12-07');

    expect(
      evolucion.meses.map((m) => [m.etiqueta, m.vendido, m.ganancia]),
    ).toEqual([
      ['oct 26', 0, 0],
      ['nov 26', 1000, 400],
      ['dic 26', 2000, 1400],
    ]);
    expect(evolucion.meses[1].comprasInsumos).toBe(5000);
    expect(evolucion.total).toEqual({
      vendido: 3000,
      sinCosto: 0,
      costo: 1200,
      ganancia: 1800,
      margen: 60,
      comprasInsumos: 5000,
    });
    expect(evolucion.avisoTortas).toBeNull();
  });

  it('lo vendido sin costo registrado no entra en la ganancia', async () => {
    const servicio = armar([venta('2026-12-02', 800, 'sin-costo')], []);

    const { total } = await servicio.evolucionMensual(3, '2026-12-07');

    expect(total).toMatchObject({
      vendido: 800,
      sinCosto: 800,
      ganancia: 0,
      margen: null,
    });
  });

  it('el costo de una torta suma los insumos que consumió', async () => {
    const servicio = armar([], [], [torta], [['t1', 1500]]);

    const evolucion = await servicio.evolucionMensual(3, '2026-12-07');

    expect(evolucion.total).toMatchObject({ costo: 6500, ganancia: 3500 });
    expect(evolucion.avisoTortas).toBeNull();
  });

  it('avisa si una torta no tiene insumos registrados', async () => {
    const servicio = armar([], [], [torta]);

    const evolucion = await servicio.evolucionMensual(3, '2026-12-07');

    expect(evolucion.total.costo).toBe(5000);
    expect(evolucion.avisoTortas).toMatch(/Costo parcial/);
  });

  it('muestra solo una categoría o solo las tortas, sin las compras', async () => {
    const servicio = armar(
      [venta('2026-12-02', 2000)],
      [{ fechaIngreso: mediodia('2026-12-01'), monto: 5000 }],
      [torta],
    );

    const tortas = await servicio.evolucionMensual(3, '2026-12-07', 'tortas');
    const tartas = await servicio.evolucionMensual(3, '2026-12-07', 'c1');

    expect(tortas.total).toMatchObject({
      vendido: 10000,
      comprasInsumos: null,
    });
    expect(tartas.total).toMatchObject({ vendido: 2000, comprasInsumos: null });
  });
});
