import { ErrorDeCampo } from '../../../common/errores/excepciones';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import type { Venta } from '../../punto-venta/ventas/entities/venta.entity';
import {
  completarPeriodo,
  dePedido,
  deVenta,
  ReporteVentasService,
} from './reporte-ventas.service';

const producto = (nombre: string, categoria: string) => ({
  nombre,
  categoria: { id: categoria },
});

describe('Reporte de ventas: armado de las transacciones', () => {
  it('una venta de mostrador reparte su descuento entre los renglones', () => {
    const venta = {
      numeroVenta: 41,
      canalOrigen: 'Presencial',
      fechaHora: new Date('2026-11-03T13:15:00Z'),
      montoTotal: 2700,
      cliente: null,
      pago: { medioPago: { nombre: 'Efectivo' } },
      detalles: [
        {
          cantidad: 2,
          precioUnitario: 500,
          producto: producto('Alfajor', 'galletitas'),
          modalidad: { id: 'm1', nombre: 'Unidad' },
        },
        {
          cantidad: 1,
          precioUnitario: 2000,
          producto: producto('Chocotorta', 'tortas'),
          modalidad: { id: 'm2', nombre: 'Porción' },
        },
      ],
    } as unknown as Venta;

    const transaccion = deVenta(venta);

    expect(transaccion).toMatchObject({
      canal: 'Mostrador',
      comprobante: 'Venta N° 41',
      fecha: '2026-11-03',
      hora: '10:15',
      cliente: 'Consumidor final',
      medioPago: 'Efectivo',
      monto: 2700,
    });
    expect(transaccion.renglones.map((r) => [r.descripcion, r.monto])).toEqual([
      ['Alfajor — Unidad', 900],
      ['Chocotorta — Porción', 1800],
    ]);
  });

  it('una compra online cuenta por la fecha de su pago', () => {
    const venta = {
      numeroVenta: 50,
      canalOrigen: 'Online',
      fechaHora: new Date('2026-10-31T23:50:00Z'),
      montoTotal: 1000,
      cliente: { id: 'c1', persona: { nombre: 'Ana', apellido: 'Pérez' } },
      pago: {
        fechaHora: new Date('2026-11-01T14:00:00Z'),
        medioPago: { nombre: 'Billetera virtual' },
      },
      detalles: [],
    } as unknown as Venta;

    expect(deVenta(venta)).toMatchObject({
      canal: 'TiendaOnline',
      fecha: '2026-11-01',
      clienteId: 'c1',
      cliente: 'Ana Pérez',
    });
  });

  it('un pedido cuenta por la fecha de entrega; la mesa dulce va a su producto y el resto es la torta', () => {
    const pedido = {
      numeroPedido: 15,
      montoTotal: 50000,
      fechaEntregaComprometida: new Date('2026-11-20T18:00:00Z'),
      cliente: { id: 'c1', persona: { nombre: 'Ana', apellido: 'Pérez' } },
      cambios: [
        {
          estado: { nombre: 'Senado' },
          fechaHora: new Date('2026-11-10T12:00:00Z'),
        },
        {
          estado: { nombre: 'Entregado' },
          fechaHora: new Date('2026-11-21T15:00:00Z'),
        },
      ],
      pagos: [
        { estado: 'Completado', medioPago: { nombre: 'Billetera virtual' } },
        { estado: 'Completado', medioPago: { nombre: 'Efectivo' } },
        { estado: 'Rechazado', medioPago: { nombre: 'QR' } },
      ],
      detalles: [
        {
          cantidad: 12,
          precioUnitario: 500,
          producto: producto('Alfajor', 'galletitas'),
          modalidad: { id: 'm1', nombre: 'Unidad' },
        },
      ],
    } as unknown as Pedido;

    const transaccion = dePedido(pedido);

    expect(transaccion).toMatchObject({
      canal: 'PedidoPersonalizado',
      comprobante: 'Pedido N° 15',
      fecha: '2026-11-21',
      medioPago: 'Billetera virtual + Efectivo',
      monto: 50000,
    });
    expect(
      transaccion.renglones.map((r) => [r.descripcion, r.categoriaId, r.monto]),
    ).toEqual([
      ['Alfajor — Unidad', 'galletitas', 6000],
      ['Torta personalizada', null, 44000],
    ]);
  });
});

describe('completarPeriodo', () => {
  it('sin fechas, toma el mes en curso', () => {
    expect(completarPeriodo({}, '2026-02-14')).toMatchObject({
      desde: '2026-02-01',
      hasta: '2026-02-28',
    });
  });

  it('rechaza un período al revés o de más de un año', () => {
    expect(() =>
      completarPeriodo({ desde: '2026-11-10', hasta: '2026-11-01' }),
    ).toThrow(ErrorDeCampo);
    expect(() =>
      completarPeriodo({ desde: '2025-01-01', hasta: '2026-06-01' }),
    ).toThrow('El período puede abarcar hasta un año.');
  });
});

describe('Ventas del inicio del panel', () => {
  const venta = (fecha: string, monto: number) => ({
    numeroVenta: 1,
    canalOrigen: 'Presencial',
    fechaHora: new Date(`${fecha}T12:00:00-03:00`),
    montoTotal: monto,
    detalles: [],
  });

  const armar = (actual: object[], anterior: object[]) => {
    const ventas = {
      paraReporte: jest
        .fn()
        .mockResolvedValueOnce(actual)
        .mockResolvedValueOnce(anterior),
    };
    const pedidos = { entregadosEntre: jest.fn().mockResolvedValue([]) };
    return new ReporteVentasService(
      ventas as never,
      pedidos as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
  };

  it('compara los últimos 30 días con los 30 anteriores, día por día', async () => {
    const servicio = armar(
      [venta('2026-11-20', 1500)],
      [venta('2026-10-01', 1000)],
    );

    const resumen = await servicio.resumenDelInicio('2026-11-20');

    expect(resumen).toMatchObject({
      desde: '2026-10-22',
      hasta: '2026-11-20',
      total: 1500,
      cantidad: 1,
      totalAnterior: 1000,
      variacion: 50,
    });
    expect(resumen.evolucion).toHaveLength(30);
  });

  it('sin ventas en el período anterior no hay variación', async () => {
    const servicio = armar([venta('2026-11-20', 1500)], []);

    await expect(
      servicio.resumenDelInicio('2026-11-20'),
    ).resolves.toMatchObject({ variacion: null });
  });
});
