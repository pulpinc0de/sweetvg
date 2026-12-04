import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type { MercadoPagoService } from '../../../integraciones/mercadopago/mercadopago.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { ConfirmacionDeSaldoService } from './confirmacion-saldo.service';
import type { ConfirmacionDeSenaService } from './confirmacion-sena.service';
import { PagosOnlineController } from './pagos-online.controller';
import { PagosOnlineService } from './pagos-online.service';
import { PagosSaldoService } from './pagos-saldo.service';
import { PagosSenaService } from './pagos-sena.service';

const transaccion = {
  transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
} as unknown as DataSource;
const pedido = { id: 'pe1', numeroPedido: 12 };
const ID_PAGO = '0b6f3f0e-8a53-4d49-9a43-0f0d7e6f5a11';

describe('PagosOnlineController', () => {
  const online = { recibirNotificacion: jest.fn() };
  const sena = { iniciar: jest.fn(), verificar: jest.fn() };
  const saldo = { iniciar: jest.fn() };
  const controlador = new PagosOnlineController(
    online as unknown as PagosOnlineService,
    sena as unknown as PagosSenaService,
    saldo as unknown as PagosSaldoService,
  );
  const usuario = { id: 'u1' } as never;

  beforeEach(() => jest.clearAllMocks());

  it.each([
    [
      { 'data.id': 'A', type: 'order' },
      undefined,
      { idDato: 'A', tipo: 'order' },
    ],
    [
      { topic: 'payment' },
      { data: { id: 7 } },
      { idDato: '7', tipo: 'payment' },
    ],
    [{}, { type: 'order' }, { idDato: undefined, tipo: 'order' }],
    [{}, undefined, { idDato: undefined, tipo: undefined }],
  ])('lee la notificación de %j y %j', async (consulta, cuerpo, esperado) => {
    await controlador.recibirNotificacion('f', 'r', consulta, cuerpo);

    expect(online.recibirNotificacion).toHaveBeenCalledWith({
      firma: 'f',
      idPedido: 'r',
      ...esperado,
    });
  });

  it('cobra y verifica sobre los pedidos de quien pide', async () => {
    await controlador.pagarSena(usuario, 'pe1');
    await controlador.pagarSaldo(usuario, 'pe1');
    await controlador.verificarPago(usuario, 'pe1');
    await controlador.verificarSena(usuario, 'pe1');

    expect(sena.iniciar).toHaveBeenCalledWith('u1', 'pe1');
    expect(saldo.iniciar).toHaveBeenCalledWith('u1', 'pe1');
    expect(sena.verificar).toHaveBeenCalledTimes(2);
  });
});

describe('Cobro de la seña y del saldo', () => {
  const carrito = (persona?: object) =>
    ({
      clienteActivo: jest.fn().mockResolvedValue({ id: 'c1', persona }),
    }) as unknown as CarritoService;
  const online = {
    iniciarCobroDeSena: jest.fn().mockResolvedValue('https://mp.test/sena'),
    iniciarCobroDeSaldo: jest.fn().mockResolvedValue('https://mp.test/saldo'),
    verificarEstado: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it.each([
    [{ email: 'm@x.test' }, 'm@x.test'],
    [undefined, null],
  ])(
    'el saldo se cobra por lo que falta (persona %j)',
    async (persona, email) => {
      const servicio = new PagosSaldoService(
        transaccion,
        carrito(persona),
        {
          tomarParaCobrarSaldo: jest
            .fn()
            .mockResolvedValue({ pedido, saldo: 300 }),
        } as unknown as PedidosService,
        {
          prepararPagoSaldoOnline: jest.fn().mockResolvedValue({ monto: 300 }),
        } as unknown as PagosService,
        online as unknown as PagosOnlineService,
      );

      await expect(servicio.iniciar('u1', 'pe1')).resolves.toEqual({
        pedidoId: 'pe1',
        numeroPedido: 12,
        montoSaldo: 300,
        urlPago: 'https://mp.test/saldo',
      });
      expect(online.iniciarCobroDeSaldo.mock.calls[0][2]).toBe(email);
    },
  );

  const armarSena = (persona: object | undefined, encontrado: unknown) => {
    const pedidos = {
      tomarParaCobrarSena: jest.fn().mockResolvedValue(pedido),
      extenderApartado: jest.fn(),
      buscarDelCliente: jest.fn().mockResolvedValue(encontrado),
    };
    const servicio = new PagosSenaService(
      transaccion,
      carrito(persona),
      pedidos as unknown as PedidosService,
      {
        prepararPagoSena: jest.fn().mockResolvedValue({ monto: 500 }),
      } as unknown as PagosService,
      online as unknown as PagosOnlineService,
      {
        obtener: jest.fn().mockResolvedValue({ minutosEsperaPago: 15 }),
      } as unknown as ConfiguracionService,
    );
    return { servicio, pedidos };
  };

  it.each([
    [{ email: 'm@x.test' }, 'm@x.test'],
    [undefined, null],
  ])(
    'cada intento de pagar la seña renueva la espera (persona %j)',
    async (persona, email) => {
      const { servicio, pedidos } = armarSena(persona, null);

      await expect(servicio.iniciar('u1', 'pe1')).resolves.toMatchObject({
        montoSena: 500,
        urlPago: 'https://mp.test/sena',
      });
      expect(pedidos.extenderApartado).toHaveBeenCalled();
      expect(online.iniciarCobroDeSena.mock.calls[0][2]).toBe(email);
    },
  );

  it('verifica solo los pagos pendientes de un pedido propio', async () => {
    const { servicio } = armarSena(undefined, {
      pagos: [{ estado: 'PendienteConfirmacion' }, { estado: 'Completado' }],
    });

    await servicio.verificar('u1', 'pe1');

    expect(online.verificarEstado).toHaveBeenCalledTimes(1);
  });

  it('no verifica un pedido ajeno', async () => {
    const { servicio } = armarSena(undefined, null);

    await expect(servicio.verificar('u1', 'pe1')).rejects.toMatchObject({
      mensaje: 'No encontramos ese pedido.',
    });
  });
});

describe('PagosOnlineService: saldo y casos raros', () => {
  const pago = (datos: object = {}) => ({
    id: ID_PAGO,
    monto: 300,
    tipo: 'Saldo',
    estado: 'PendienteConfirmacion',
    idOperacionExterno: 'ord-1',
    venta: null,
    pedido: { id: 'pe1' },
    ...datos,
  });
  const orden = (datos: object = {}) => ({
    id: 'ord-1',
    estado: 'aprobado',
    montoPagado: 300,
    referenciaExterna: ID_PAGO,
    ...datos,
  });
  const avisos = { alCliente: null, alAdministrador: null };

  const armar = (bloqueado: object | null, respuesta = orden()) => {
    const piezas = {
      mercadoPago: {
        obtenerOrden: jest.fn().mockResolvedValue(respuesta),
        crearCobro: jest
          .fn()
          .mockResolvedValue({ idOrden: 'nueva', urlPago: 'u' }),
        cancelarOrden: jest.fn(),
      },
      pagos: {
        buscarBloqueado: jest.fn().mockResolvedValue(bloqueado),
        completar: jest.fn(),
        rechazar: jest.fn(),
        registrarOrdenExterna: jest.fn(),
      },
      sena: { avisar: jest.fn() },
      saldo: {
        confirmar: jest.fn().mockResolvedValue(avisos),
        montoDistinto: jest.fn().mockResolvedValue(avisos),
      },
      ventas: {
        cargarParaConfirmar: jest.fn().mockResolvedValue({
          id: 'v1',
          numeroVenta: 1,
          carrito: null,
          cliente: null,
          detalles: [],
          fechaHoraRetiro: null,
        }),
        marcarPagada: jest.fn(),
      },
      correo: { enviar: jest.fn() },
    };
    const servicio = new PagosOnlineService(
      {
        get: () => ({ urlFrontend: 'https://tienda.test' }),
      } as unknown as ConfigService<never, true>,
      transaccion,
      piezas.mercadoPago as unknown as MercadoPagoService,
      piezas.pagos as unknown as PagosService,
      piezas.ventas as unknown as VentasService,
      {
        descontar: jest.fn().mockResolvedValue([]),
      } as unknown as StockVidrieraService,
      {} as CarritoService,
      {} as ClientesService,
      piezas.correo as unknown as CorreoService,
      piezas.sena as unknown as ConfirmacionDeSenaService,
      piezas.saldo as unknown as ConfirmacionDeSaldoService,
    );
    return { servicio, ...piezas };
  };
  const verificar = (t: ReturnType<typeof armar>) =>
    t.servicio.verificarEstado({ idOperacionExterno: 'ord-1' } as never);

  it('el saldo del pedido tiene un solo ítem por lo que falta', async () => {
    const t = armar(null);

    await t.servicio.iniciarCobroDeSaldo(
      pedido,
      pago({ idOperacionExterno: null }) as never,
      null,
    );

    expect(t.mercadoPago.crearCobro).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          {
            titulo: 'Saldo del pedido N° 12',
            cantidad: 1,
            precioUnitario: 300,
          },
        ],
      }),
    );
  });

  it('sin orden no hay nada que verificar', async () => {
    const t = armar(null);

    await t.servicio.verificarEstado({ idOperacionExterno: null } as never);

    expect(t.mercadoPago.obtenerOrden).not.toHaveBeenCalled();
  });

  it.each([
    [300, 'confirmar'],
    [200, 'montoDistinto'],
  ] as const)('un saldo pagado con %i usa %s', async (montoPagado, metodo) => {
    const t = armar(pago(), orden({ montoPagado }));

    await verificar(t);

    expect(t.saldo[metodo]).toHaveBeenCalled();
    expect(t.sena.avisar).toHaveBeenCalledWith(avisos);
  });

  it.each([
    ['sin cobro en el sistema', null],
    ['sin venta ni pedido', pago({ pedido: null })],
  ])('ignora una orden %s', async (_caso, bloqueado) => {
    const t = armar(bloqueado);

    await verificar(t);

    expect(t.pagos.completar).not.toHaveBeenCalled();
    expect(t.saldo.confirmar).not.toHaveBeenCalled();
  });

  it('una compra sin carrito, cliente ni correo igual se confirma', async () => {
    const t = armar(pago({ pedido: null, venta: { id: 'v1' }, tipo: 'Total' }));

    await verificar(t);

    expect(t.pagos.completar).toHaveBeenCalled();
    expect(t.correo.enviar).not.toHaveBeenCalled();
  });

  it('un cobro que no llegó a crear la orden y ya no espera no se toca', async () => {
    const t = armar(pago({ estado: 'Completado' }));

    await t.servicio.cerrarSiAbandonado({
      id: ID_PAGO,
      idOperacionExterno: null,
    } as never);

    expect(t.pagos.rechazar).not.toHaveBeenCalled();
  });
});
