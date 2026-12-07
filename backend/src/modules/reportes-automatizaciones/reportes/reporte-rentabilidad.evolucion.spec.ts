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
  const armar = (ventas: object[], compras: object[]) =>
    new ReporteRentabilidadService(
      { paraReporte: jest.fn().mockResolvedValue(ventas) } as never,
      { entregadosEntre: jest.fn().mockResolvedValue([]) } as never,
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
    );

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
});
