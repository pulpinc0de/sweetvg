import { InsumosDelPedidoService } from './insumos-del-pedido.service';

describe('Costo de los insumos de las tortas', () => {
  const armar = (consumido: [string, object[]][]) => {
    const servicio = new InsumosDelPedidoService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {
        consumidoPorPedidos: jest.fn().mockResolvedValue(new Map(consumido)),
      } as never,
      {} as never,
      {} as never,
    );
    jest
      .spyOn(servicio, 'necesidades')
      .mockImplementation((pedido) =>
        Promise.resolve(
          pedido.pisos.length > 0
            ? [{ insumoId: 'harina', cantidad: 3 }]
            : [{ insumoId: 'harina', cantidad: 1 }],
        ),
      );
    return servicio;
  };
  const pedido = (
    detalles: { producto: { id: string }; cantidad: number }[],
  ) => ({
    id: 'p1',
    cubierta: 'Crema',
    pisos: [{ pesoKg: 1, sabor: 'Vainilla', relleno: 'Crema' }],
    detalles,
  });
  const consumos: [string, object[]][] = [
    [
      'p1',
      [
        { insumoId: 'harina', costo: 400 },
        { insumoId: 'cacao', costo: 100.5 },
      ],
    ],
  ];

  it('una torta sola se lleva todo lo consumido', async () => {
    const costos = await armar(consumos).costoDeInsumosDeTortas([pedido([])]);
    expect(costos.get('p1')).toBe(500.5);
  });

  it('con mesa dulce, reparte lo que usan las dos partes', async () => {
    const costos = await armar(consumos).costoDeInsumosDeTortas([
      pedido([{ producto: { id: 'x' }, cantidad: 6 }]),
    ]);
    expect(costos.get('p1')).toBe(400.5);
  });

  it('sin consumos registrados no figura', async () => {
    const costos = await armar([]).costoDeInsumosDeTortas([pedido([])]);
    expect(costos.size).toBe(0);
  });
});
