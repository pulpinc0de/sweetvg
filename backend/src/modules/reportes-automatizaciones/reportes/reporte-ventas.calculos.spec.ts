import { CanalReporte } from './dto/respuesta-reporte-ventas.dto';
import {
  calcularReporteVentas,
  repartirTotal,
  type TransaccionVendida,
} from './reporte-ventas.calculos';

function transaccion(
  cambios: Partial<TransaccionVendida> = {},
): TransaccionVendida {
  return {
    canal: CanalReporte.Mostrador,
    comprobante: 'Venta N° 1',
    fecha: '2026-11-03',
    hora: '10:00',
    clienteId: null,
    cliente: 'Consumidor final',
    medioPago: 'Efectivo',
    monto: 1000,
    renglones: [
      {
        clave: 'alfajor',
        descripcion: 'Alfajor — Unidad',
        categoriaId: 'galletitas',
        cantidad: 2,
        monto: 1000,
      },
    ],
    ...cambios,
  };
}

const NOVIEMBRE = { desde: '2026-11-01', hasta: '2026-11-30' };

describe('repartirTotal', () => {
  it('reparte un descuento en proporción y la suma da exacto el total', () => {
    expect(repartirTotal([1000, 2000], 2700)).toEqual([900, 1800]);
    const partes = repartirTotal([333.33, 333.33, 333.34], 900);
    expect(partes.reduce((a, b) => a + b, 0)).toBeCloseTo(900, 2);
  });
});

describe('calcularReporteVentas', () => {
  const ventas = [
    transaccion({
      comprobante: 'Venta N° 1',
      fecha: '2026-11-03',
      monto: 1000,
    }),
    transaccion({
      comprobante: 'Venta N° 2',
      fecha: '2026-11-03',
      hora: '09:00',
      monto: 3000,
      renglones: [
        {
          clave: 'choco',
          descripcion: 'Chocotorta — Entera',
          categoriaId: 'tortas',
          cantidad: 1,
          monto: 3000,
        },
      ],
    }),
    transaccion({
      canal: CanalReporte.TiendaOnline,
      comprobante: 'Venta N° 3',
      fecha: '2026-11-10',
      clienteId: 'ana',
      cliente: 'Ana Pérez',
      monto: 2000,
      renglones: [
        {
          clave: 'alfajor',
          descripcion: 'Alfajor — Unidad',
          categoriaId: 'galletitas',
          cantidad: 4,
          monto: 2000,
        },
      ],
    }),
    transaccion({
      canal: CanalReporte.PedidoPersonalizado,
      comprobante: 'Pedido N° 7',
      fecha: '2026-11-20',
      monto: 4000,
      renglones: [
        {
          clave: 'torta-personalizada',
          descripcion: 'Torta personalizada',
          categoriaId: null,
          cantidad: 1,
          monto: 4000,
        },
      ],
    }),
  ];

  it('calcula total, transacciones, ticket promedio y participación por canal', () => {
    const reporte = calcularReporteVentas(ventas, NOVIEMBRE);
    expect(reporte.resumen).toEqual({
      cantidad: 4,
      total: 10000,
      ticketPromedio: 2500,
    });
    expect(
      reporte.porCanal.map((c) => [c.canal, c.cantidad, c.total, c.porcentaje]),
    ).toEqual([
      ['Mostrador', 2, 4000, 40],
      ['TiendaOnline', 1, 2000, 20],
      ['PedidoPersonalizado', 1, 4000, 40],
    ]);
  });

  it('ordena los más vendidos por unidades y por monto, con la torta personalizada como línea propia', () => {
    const reporte = calcularReporteVentas(ventas, NOVIEMBRE);
    expect(reporte.masVendidosPorUnidades[0]).toEqual({
      descripcion: 'Alfajor — Unidad',
      cantidad: 6,
      monto: 3000,
    });
    expect(reporte.masVendidosPorMonto.map((p) => p.descripcion)).toEqual([
      'Torta personalizada',
      'Alfajor — Unidad',
      'Chocotorta — Entera',
    ]);
  });

  it('arma el corte de control por canal y por día, con subtotales', () => {
    const [mostrador] = calcularReporteVentas(ventas, NOVIEMBRE).detalle;
    expect(mostrador).toMatchObject({
      canal: 'Mostrador',
      cantidad: 2,
      total: 4000,
      porcentaje: 40,
    });
    expect(mostrador.dias).toHaveLength(1);
    expect(mostrador.dias[0]).toMatchObject({
      fecha: '2026-11-03',
      cantidad: 2,
      total: 4000,
    });
    // Dentro del día, por hora.
    expect(mostrador.dias[0].transacciones.map((t) => t.comprobante)).toEqual([
      'Venta N° 2',
      'Venta N° 1',
    ]);
  });

  it('con categoría, suma solo esos renglones y deja afuera la torta personalizada', () => {
    const reporte = calcularReporteVentas(ventas, {
      ...NOVIEMBRE,
      categoriaId: 'galletitas',
    });
    expect(reporte.resumen).toEqual({
      cantidad: 2,
      total: 3000,
      ticketPromedio: 1500,
    });
  });

  it('filtra por canal y por cliente', () => {
    expect(
      calcularReporteVentas(ventas, {
        ...NOVIEMBRE,
        canal: CanalReporte.Mostrador,
      }).porCanal.map((c) => c.canal),
    ).toEqual(['Mostrador']);
    expect(
      calcularReporteVentas(ventas, { ...NOVIEMBRE, clienteId: 'ana' }).resumen
        .total,
    ).toBe(2000);
  });

  it('agrupa por día hasta 31 días y por semana en períodos más largos, sin huecos', () => {
    const porDia = calcularReporteVentas(ventas, NOVIEMBRE);
    expect(porDia.agrupacion).toBe('dia');
    expect(porDia.evolucion).toHaveLength(30);
    expect(porDia.evolucion[2]).toEqual({
      desde: '2026-11-03',
      etiqueta: '03/11',
      cantidad: 2,
      total: 4000,
    });

    const porSemana = calcularReporteVentas(ventas, {
      desde: '2026-10-01',
      hasta: '2026-11-30',
    });
    expect(porSemana.agrupacion).toBe('semana');
    // La semana del lunes 02/11 incluye las dos ventas del martes 03/11.
    expect(
      porSemana.evolucion.find((p) => p.desde === '2026-11-02'),
    ).toMatchObject({ etiqueta: 'Semana del 02/11', cantidad: 2 });
  });

  it('sin ventas, todo en cero y sin detalle', () => {
    const reporte = calcularReporteVentas([], NOVIEMBRE);
    expect(reporte.resumen).toEqual({
      cantidad: 0,
      total: 0,
      ticketPromedio: 0,
    });
    expect(reporte.detalle).toEqual([]);
  });
});
