import { instanteLocal } from '../../../common/utils/fechas';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { ComprasService } from '../compras/compras.service';
import type { DesistirPedidoService } from '../pagos-online/desistir-pedido.service';
import { MisPedidosService } from './mis-pedidos.service';

const AHORA = instanteLocal('2026-11-20', '10:00');
const ANTES = instanteLocal('2026-11-19', '10:00');
const DESPUES = instanteLocal('2026-11-21', '10:00');

const pago = (datos: object = {}) => ({
  tipo: 'Sena',
  estado: 'Completado',
  monto: 500,
  fechaHora: AHORA,
  ...datos,
});

const pedido = (estado: string, datos: object = {}) => ({
  id: 'pe1',
  numeroPedido: 12,
  tipoPedido: 'Torta',
  cubierta: 'Crema',
  estado: { nombre: estado },
  solicitud: null as object | null,
  pagos: [] as object[],
  montoTotal: 1000,
  montoSena: 500,
  fechaPedido: ANTES,
  fechaEntregaComprometida: DESPUES,
  fechaLimiteSena: null as Date | null,
  fechaAcreditacionSena: null as Date | null,
  plazoCancelacionHoras: 48,
  motivoCancelacion: null as string | null,
  ...datos,
});

describe('MisPedidosService', () => {
  let compras: { pendientesDeRetiro: jest.Mock };
  let pedidos: { listarDelCliente: jest.Mock; buscarDelCliente: jest.Mock };
  let desistir: { desistir: jest.Mock };
  let servicio: MisPedidosService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    compras = { pendientesDeRetiro: jest.fn().mockResolvedValue([]) };
    pedidos = {
      listarDelCliente: jest.fn().mockResolvedValue([]),
      buscarDelCliente: jest.fn(),
    };
    desistir = { desistir: jest.fn() };
    servicio = new MisPedidosService(
      compras as unknown as ComprasService,
      {
        clienteActivo: jest.fn().mockResolvedValue({ id: 'c1' }),
      } as unknown as CarritoService,
      pedidos as unknown as PedidosService,
      {
        obtener: jest.fn().mockResolvedValue({ minutosEsperaPago: 15 }),
      } as unknown as ConfiguracionService,
      desistir as unknown as DesistirPedidoService,
    );
  });

  afterEach(() => jest.useRealTimers());

  const ver = (encontrado: object) => {
    pedidos.buscarDelCliente.mockResolvedValue(encontrado);
    return servicio.verPedido('u1', 'pe1');
  };

  it('junta pedidos y compras, sin los entregados', async () => {
    pedidos.listarDelCliente.mockResolvedValue([
      pedido('Senado'),
      pedido('Entregado', { id: 'viejo' }),
    ]);
    compras.pendientesDeRetiro.mockResolvedValue([
      {
        id: 'v1',
        numeroVenta: 3,
        fechaHora: AHORA,
        fechaHoraRetiro: DESPUES,
        montoTotal: 200,
      },
      {
        id: 'v2',
        numeroVenta: 4,
        fechaHora: ANTES,
        fechaHoraRetiro: null,
        montoTotal: 100,
      },
    ]);

    const filas = await servicio.listar('u1');
    const porRetiro = await servicio.listar('u1', 'retiro', 'antiguo');

    expect(filas.map((f) => f.id)).toEqual(['v1', 'pe1', 'v2']);
    expect(filas[0].mensaje).toContain('Retirala en el local');
    expect(filas[2].mensaje).toBeNull();
    expect(porRetiro.at(-1)?.id).toBe('v2');
  });

  it('avisa si el pedido no es suyo', async () => {
    await expect(ver(null as never)).rejects.toMatchObject({
      mensaje: 'No encontramos ese pedido.',
    });
  });

  it('describe el pedido cuando trae sus pisos y su mesa dulce', async () => {
    const conDetalle = await ver(
      pedido('Senado', {
        pisos: [],
        detalles: [{ cantidad: 6, producto: { nombre: 'Muffin' } }],
      }),
    );
    const vacio = await ver(pedido('Senado', { pisos: [], detalles: [] }));

    expect(conDetalle.descripcion).toBe('Mesa dulce: 6 × Muffin');
    expect(vacio.descripcion).toBeNull();
  });

  describe('mientras paga la seña de una compra', () => {
    it.each([
      [
        { fechaLimiteSena: DESPUES },
        'hasta las 10:00 hs',
        { puedePagar: true, esperandoConfirmacion: false },
      ],
      [
        {},
        'Podés intentarlo de nuevo.',
        { puedePagar: false, esperandoConfirmacion: false },
      ],
      [
        { pagos: [pago({ estado: 'PendienteConfirmacion' })] },
        'Estamos confirmando tu pago',
        { puedePagar: false, esperandoConfirmacion: true },
      ],
    ])('con %j lo explica', async (datos, mensaje, sena) => {
      const fila = await ver(pedido('PendienteDeSena', datos));

      expect(fila.estadoEtiqueta).toBe('Esperando el pago de la seña');
      expect(fila.mensaje).toContain(mensaje);
      expect(fila.sena).toMatchObject(sena);
      expect(fila.cancelacion).toBeNull();
    });
  });

  it.each([
    [{ fechaLimiteSena: DESPUES }, 'antes del'],
    [{}, 'para reservarlo'],
  ])(
    'un pedido viejo sin seña (%j) se puede cancelar sin cargo',
    async (datos, mensaje) => {
      const fila = await ver(
        pedido('PendienteDeSena', { solicitud: {}, ...datos }),
      );

      expect(fila.mensaje).toContain(mensaje);
      expect(fila.cancelacion?.aviso).toContain('sin ningún cargo');
    },
  );

  it('señado y en plazo: informa hasta cuándo cancelar', async () => {
    const fila = await ver(
      pedido('Senado', { fechaAcreditacionSena: ANTES, pagos: [pago()] }),
    );

    expect(fila.fechaLimiteCancelacion).toEqual(DESPUES);
    expect(fila.mensaje).toContain('Podés cancelar el pedido hasta');
    expect(fila.cancelacion?.aviso).toContain('no será reintegrada');
    expect(fila.saldoPendiente).toBe(500);
    expect(fila.saldo).toBeNull();
  });

  it('señado fuera de plazo: ya no se cancela', async () => {
    const fila = await ver(
      pedido('Senado', {
        fechaAcreditacionSena: ANTES,
        plazoCancelacionHoras: 1,
      }),
    );

    expect(fila.mensaje).toBe('Recibimos tu seña.');
    expect(fila.cancelacion).toBeNull();
    expect(fila.fechaLimiteCancelacion).toBeNull();
  });

  it.each([
    ['EnProduccion', {}, 'Estamos preparando tu pedido.'],
    ['Cancelado', { motivoCancelacion: 'Lo pidió' }, 'Lo pidió'],
    ['Entregado', {}, null],
  ])('en %s muestra su mensaje', async (estado, datos, mensaje) => {
    const fila = await ver(pedido(estado, datos));

    expect(fila.mensaje).toBe(mensaje);
    expect(fila.cancelacion).toBeNull();
  });

  it.each([
    [[pago({ monto: 1000 })], 'ya está pago', null],
    [[pago()], 'Podés pagar el saldo', { puedePagar: true }],
    [
      [pago(), pago({ tipo: 'Saldo', estado: 'PendienteConfirmacion' })],
      'confirmando el pago del saldo',
      { puedePagar: false },
    ],
  ])('listo para retirar: %#', async (pagos, mensaje, saldo) => {
    const fila = await ver(pedido('ListoParaEntrega', { pagos }));

    expect(fila.mensaje).toContain(mensaje);
    if (saldo) expect(fila.saldo).toMatchObject(saldo);
    else expect(fila.saldo).toBeNull();
  });

  it('cancela y devuelve el pedido como quedó', async () => {
    pedidos.buscarDelCliente.mockResolvedValue(pedido('Cancelado'));

    await expect(
      servicio.cancelarPedido('u1', 'pe1', 'Senado'),
    ).resolves.toMatchObject({ estado: 'Cancelado' });
    expect(desistir.desistir).toHaveBeenCalledWith('u1', 'pe1', 'Senado');
  });
});
