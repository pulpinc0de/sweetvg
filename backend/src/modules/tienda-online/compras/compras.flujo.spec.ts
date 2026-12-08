import type { DataSource } from 'typeorm';
import { instanteLocal } from '../../../common/utils/fechas';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { CuponesService } from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/cupones.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { PagosOnlineService } from '../pagos-online/pagos-online.service';
import { ComprasController } from './compras.controller';
import { ComprasService } from './compras.service';

/** Viernes 20/11/2026 a las 10:00. */
const AHORA = instanteLocal('2026-11-20', '10:00');
const dia = (fecha: string) => instanteLocal(fecha, '09:00');

const linea = (datos: object = {}) => ({
  productoId: 'p1',
  modalidadId: 'm1',
  categoriaId: 'cat1',
  titulo: 'Chocotorta (Porción)',
  cantidad: 2,
  precioUnitario: 100,
  ...datos,
});

const cuponVigente = (datos: object = {}) => ({
  id: 'cup1',
  codigo: 'ABCD2345',
  porcentaje: 10,
  categoriaId: 'cat1',
  categoria: 'Tortas',
  vence: dia('2026-12-01'),
  ...datos,
});

const venta = (datos: object = {}) => ({
  id: 'v1',
  numeroVenta: 8,
  estado: 'Pendiente',
  montoTotal: 200,
  montoDescuentoCupon: null,
  fechaHora: AHORA,
  fechaHoraRetiro: dia('2026-11-23'),
  fechaHoraRetiroEfectivo: null,
  detalles: [
    {
      producto: { nombre: 'Chocotorta' },
      modalidad: { nombre: 'Porción' },
      cantidad: 2,
      precioUnitario: 100,
    },
  ],
  pago: {
    estado: 'PendienteConfirmacion',
    fechaHora: AHORA,
    medioPago: { nombre: 'Billetera virtual' },
  },
  ...datos,
});

describe('ComprasService', () => {
  let carrito: Record<string, jest.Mock>;
  let ventas: Record<string, jest.Mock>;
  let pagos: Record<string, jest.Mock>;
  let pagosOnline: Record<string, jest.Mock>;
  let pedidos: { entregadosDelCliente: jest.Mock };
  let cupones: Record<string, jest.Mock>;
  let servicio: ComprasService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    carrito = {
      lineasActuales: jest.fn().mockResolvedValue({
        cliente: { id: 'c1' },
        carritoId: 'car1',
        lineas: [linea()],
      }),
      revisarParaComprar: jest.fn().mockResolvedValue({
        cliente: { id: 'c1', persona: { email: 'a@x.test' } },
        carrito: { id: 'car1' },
        lineas: [linea()],
        total: 200,
      }),
      clienteActivo: jest.fn().mockResolvedValue({ id: 'c1' }),
    };
    ventas = {
      idDeVentaDelCarrito: jest.fn().mockResolvedValue(null),
      prepararVentaOnline: jest.fn().mockResolvedValue(venta()),
      pendientesDeRetiroDelCliente: jest.fn().mockResolvedValue([venta()]),
      historialDelCliente: jest.fn().mockResolvedValue([]),
      buscarDelCliente: jest.fn().mockResolvedValue(venta()),
    };
    pagos = { prepararPagoOnline: jest.fn().mockResolvedValue({ id: 'pg1' }) };
    pagosOnline = {
      iniciarCobro: jest.fn().mockResolvedValue('https://mp.test/c'),
      verificarEstado: jest.fn(),
      cerrarSiAbandonado: jest.fn(),
    };
    pedidos = { entregadosDelCliente: jest.fn().mockResolvedValue([]) };
    cupones = {
      delCliente: jest.fn().mockResolvedValue(null),
      calcular: jest.fn().mockResolvedValue({ total: 20 }),
      exigirDescuento: jest
        .fn()
        .mockResolvedValue({ porLinea: [20], total: 20 }),
      vincular: jest.fn(),
      liberar: jest.fn(),
    };
    servicio = new ComprasService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      carrito as unknown as CarritoService,
      ventas as unknown as VentasService,
      pagos as unknown as PagosService,
      pagosOnline as unknown as PagosOnlineService,
      {
        obtener: jest.fn().mockResolvedValue({ minutosEsperaPago: 15 }),
        horariosDeAtencion: jest.fn().mockResolvedValue(
          [1, 2, 3, 4, 5, 6].map((diaSemana) => ({
            diaSemana,
            horaDesde: '08:00',
            horaHasta: '12:00',
          })),
        ),
        periodosNoLaborablesDesde: jest.fn().mockResolvedValue([]),
      } as unknown as ConfiguracionService,
      pedidos as unknown as PedidosService,
      cupones as unknown as CuponesService,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('cupón en el carrito', () => {
    it('sin cupón no descuenta nada', async () => {
      carrito.lineasActuales.mockResolvedValue({
        cliente: { id: 'c1' },
        carritoId: null,
        lineas: [],
      });

      await expect(servicio.cupon('u1')).resolves.toMatchObject({
        cupon: null,
        montoDescuento: 0,
      });
      expect(ventas.idDeVentaDelCarrito).not.toHaveBeenCalled();
    });

    it('muestra cuánto descontaría', async () => {
      cupones.delCliente.mockResolvedValue(cuponVigente());

      await expect(servicio.cupon('u1')).resolves.toMatchObject({
        cupon: { codigo: 'ABCD2345', porcentaje: 10 },
        total: 200,
        montoDescuento: 20,
        totalConCupon: 180,
        aviso: null,
      });
    });

    it.each([
      ['de su categoría sin descuento posible', 'cat1', 'no tienen descuento'],
      ['sin categoría', null, 'no tienen descuento'],
      ['de otra categoría', 'otra', 'agregá algún producto'],
    ])('avisa con productos %s', async (_caso, categoriaId, aviso) => {
      cupones.delCliente.mockResolvedValue(cuponVigente({ categoriaId }));
      cupones.calcular.mockResolvedValue({ total: 0 });

      const respuesta = await servicio.cupon('u1');

      expect(respuesta.aviso).toContain(aviso);
    });
  });

  it('informa los días de retiro', async () => {
    const horarios = await servicio.horariosDeRetiro();

    expect(horarios.hoy).toBe('2026-11-20');
    expect(horarios.dias.length).toBeGreaterThan(0);
  });

  describe('iniciar la compra', () => {
    const datos = { fecha: '2026-11-23', hora: '09:00' };

    it('prepara la venta, el pago y pide el cobro', async () => {
      await expect(servicio.iniciarCompra('u1', datos)).resolves.toEqual({
        ventaId: 'v1',
        numeroVenta: 8,
        urlPago: 'https://mp.test/c',
      });
      expect(cupones.liberar).toHaveBeenCalled();
      expect(pagosOnline.iniciarCobro.mock.calls[0][2]).toEqual([
        { titulo: 'Chocotorta (Porción)', cantidad: 2, precioUnitario: 100 },
      ]);
    });

    it('con cupón cobra cada producto con su descuento', async () => {
      cupones.delCliente.mockResolvedValue(cuponVigente());
      carrito.revisarParaComprar.mockResolvedValue({
        cliente: { id: 'c1' },
        carrito: { id: 'car1' },
        lineas: [linea()],
        total: 200,
      });

      await servicio.iniciarCompra('u1', { ...datos, usarCupon: true });

      expect(ventas.prepararVentaOnline.mock.calls[0][1]).toMatchObject({
        montoTotal: 180,
        montoDescuentoCupon: 20,
      });
      expect(cupones.vincular).toHaveBeenCalled();
      expect(pagosOnline.iniciarCobro.mock.calls[0][2][0].precioUnitario).toBe(
        90,
      );
      expect(pagosOnline.iniciarCobro.mock.calls[0][3]).toBeNull();
    });

    it('una línea sin descuento se cobra entera', async () => {
      cupones.delCliente.mockResolvedValue(cuponVigente());
      cupones.exigirDescuento.mockResolvedValue({ porLinea: [], total: 0 });

      await servicio.iniciarCompra('u1', { ...datos, usarCupon: true });

      expect(pagosOnline.iniciarCobro.mock.calls[0][2][0].precioUnitario).toBe(
        100,
      );
    });

    it('si el cupón ya no está, avisa', async () => {
      await expect(
        servicio.iniciarCompra('u1', { ...datos, usarCupon: true }),
      ).rejects.toMatchObject({ campo: 'usarCupon' });
      expect(ventas.prepararVentaOnline).not.toHaveBeenCalled();
    });

    it.each([
      ['2026-11-22', '09:00', 'fecha'],
      ['2026-11-23', '15:00', 'hora'],
    ])('rechaza retirar el %s a las %s', async (fecha, hora, campo) => {
      await expect(
        servicio.iniciarCompra('u1', { fecha, hora }),
      ).rejects.toMatchObject({ campo });
    });
  });

  describe('ver y verificar una compra', () => {
    it('informa hasta cuándo se espera la confirmación', async () => {
      await expect(servicio.verCompra('u1', 'v1')).resolves.toMatchObject({
        esperandoConfirmacion: true,
        confirmacionPendienteHasta: instanteLocal('2026-11-20', '10:15'),
        items: [{ nombre: 'Chocotorta', subtotal: 200 }],
        pago: { medio: 'Billetera virtual' },
      });
    });

    it('sin pago no espera nada', async () => {
      ventas.buscarDelCliente.mockResolvedValue(venta({ pago: null }));

      await expect(servicio.verificarPago('u1', 'v1')).resolves.toMatchObject({
        pago: null,
        esperandoConfirmacion: false,
        confirmacionPendienteHasta: null,
      });
      expect(pagosOnline.verificarEstado).not.toHaveBeenCalled();
    });

    it('consulta a la billetera si el pago sigue pendiente', async () => {
      await servicio.verificarPago('u1', 'v1');

      expect(pagosOnline.verificarEstado).toHaveBeenCalled();
    });

    it('no muestra una compra ajena', async () => {
      ventas.buscarDelCliente.mockResolvedValue(null);

      await expect(servicio.verCompra('u1', 'v1')).rejects.toMatchObject({
        mensaje: 'No encontramos esa compra.',
      });
    });
  });

  it('lista las compras pendientes de retiro', async () => {
    await expect(servicio.pendientesDeRetiro('u1')).resolves.toEqual([
      expect.objectContaining({ id: 'v1', montoTotal: 200 }),
    ]);
  });

  describe('historial', () => {
    const pedido = (datos: object = {}) => ({
      id: 'pe1',
      numeroPedido: 3,
      tipoPedido: 'Torta',
      cubierta: 'Crema',
      pisos: [],
      detalles: [],
      fechaPedido: dia('2026-11-01'),
      fechaEntregaComprometida: dia('2026-11-10'),
      montoTotal: 1000,
      cambios: [
        { estado: { nombre: 'Entregado' }, fechaHora: dia('2026-11-11') },
        { estado: { nombre: 'Senado' }, fechaHora: dia('2026-11-02') },
      ],
      pagos: [
        {
          estado: 'Completado',
          tipo: 'Saldo',
          medioPago: { nombre: 'QR' },
          monto: 500,
          fechaHora: dia('2026-11-11'),
        },
        {
          estado: 'Completado',
          tipo: 'Sena',
          medioPago: { nombre: 'Efectivo' },
          monto: 500,
          fechaHora: dia('2026-11-02'),
        },
        { estado: 'Rechazado' },
      ],
      ...datos,
    });

    beforeEach(() => {
      ventas.historialDelCliente.mockResolvedValue([
        venta({
          fechaHora: dia('2026-11-05'),
          fechaHoraRetiro: dia('2026-11-06'),
        }),
      ]);
      pedidos.entregadosDelCliente.mockResolvedValue([pedido()]);
    });

    it('junta compras y pedidos, lo comprado más reciente primero', async () => {
      const filas = await servicio.historial('u1');

      expect(filas.map((f) => f.origen)).toEqual(['Compra', 'Pedido']);
      expect(filas[0].resumen).toBe('2 × Chocotorta (Porción)');
      expect(filas[1]).toMatchObject({
        fechaHoraRetiroEfectivo: dia('2026-11-11'),
        resumen: 'Torta personalizada',
        pagos: [
          { concepto: 'Seña', medio: 'Efectivo' },
          { concepto: 'Saldo', medio: 'QR' },
        ],
      });
    });

    it('por retiro usa cuándo se retiró, o la hora elegida si no está', async () => {
      pedidos.entregadosDelCliente.mockResolvedValue([pedido({ cambios: [] })]);

      const filas = await servicio.historial('u1', 'retiro', 'antiguo');

      expect(filas.map((f) => f.origen)).toEqual(['Compra', 'Pedido']);
      expect(filas[1].fechaHoraRetiroEfectivo).toBeNull();
    });
  });

  it('registra el fallo de un cobro abandonado aunque no sea un Error', async () => {
    Object.assign(pagos, {
      pendientesDeConfirmarAntesDe: jest
        .fn()
        .mockResolvedValue([{ id: 'pg1' }]),
    });
    pagosOnline.cerrarSiAbandonado.mockRejectedValue('sin detalle');

    await expect(servicio.cerrarComprasAbandonadas()).resolves.toBe(1);
  });

  it('el controlador usa siempre las compras de quien pide', async () => {
    const dobles = {
      horariosDeRetiro: jest.fn(),
      cupon: jest.fn(),
      iniciarCompra: jest.fn(),
      historial: jest.fn(),
      verCompra: jest.fn(),
      verificarPago: jest.fn(),
    };
    const controlador = new ComprasController(
      dobles as unknown as ComprasService,
    );
    const usuario = { id: 'u1' } as never;

    await controlador.horariosDeRetiro();
    await controlador.cupon(usuario);
    await controlador.iniciar(usuario, { fecha: 'f', hora: 'h' });
    await controlador.historial(usuario, {
      orden: 'retiro',
      sentido: 'antiguo',
    });
    await controlador.ver(usuario, 'v1');
    await controlador.verificarPago(usuario, 'v1');

    expect(dobles.cupon).toHaveBeenCalledWith('u1');
    expect(dobles.historial).toHaveBeenCalledWith('u1', 'retiro', 'antiguo');
    expect(dobles.verCompra).toHaveBeenCalledWith('u1', 'v1');
    expect(dobles.verificarPago).toHaveBeenCalledWith('u1', 'v1');
  });
});
