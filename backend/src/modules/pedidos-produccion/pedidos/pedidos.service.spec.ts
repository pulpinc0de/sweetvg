import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import type { ReservasInsumoService } from '../../inventario-catalogo/insumos/reservas-insumo.service';
import type { ProduccionService } from '../produccion/produccion.service';
import { CambioEstadoPedido } from './entities/cambio-estado-pedido.entity';
import { DetallePedido } from './entities/detalle-pedido.entity';
import { EstadoPedido } from './entities/estado-pedido.entity';
import { EstimacionCostoTorta } from './entities/estimacion-costo-torta.entity';
import { Pedido } from './entities/pedido.entity';
import { PisoTorta } from './entities/piso-torta.entity';
import type { InsumosDelPedidoService } from './insumos-del-pedido.service';
import {
  type DatosPedidoOnline,
  type DatosPedidoPresencial,
  PedidosService,
} from './pedidos.service';

const AHORA = new Date('2026-11-20T10:00:00-03:00');
const ANTES = new Date('2026-11-19T10:00:00-03:00');
const DESPUES = new Date('2026-11-21T10:00:00-03:00');

const enEstado = (nombre: string, datos: object = {}) => ({
  id: 'pe1',
  numeroPedido: 12,
  estado: { nombre },
  solicitud: null,
  fechaLimiteSena: null,
  plazoCancelacionHoras: 24,
  fechaAcreditacionSena: ANTES,
  ...datos,
});

function armar() {
  const crear = (datos: object) => ({ ...datos });
  const repo = <T extends Record<string, jest.Mock>>(extra = {} as T) => ({
    create: jest.fn(crear),
    save: jest.fn((d: object) => Promise.resolve({ id: 'pe1', ...d })),
    ...extra,
  });
  const pedidos = repo({
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    findOneOrFail: jest
      .fn()
      .mockResolvedValue({ id: 'pe1', numeroPedido: 12, pagos: [] }),
    count: jest.fn().mockResolvedValue(0),
    exists: jest.fn().mockResolvedValue(true),
    update: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
  });
  const estados = {
    findOneByOrFail: jest.fn(({ nombre }: { nombre: string }) =>
      Promise.resolve({ id: `e-${nombre}`, nombre }),
    ),
  };
  const cambios = repo();
  const estimaciones = repo();
  const porEntidad = new Map<unknown, unknown>([
    [Pedido, pedidos],
    [EstadoPedido, estados],
    [CambioEstadoPedido, cambios],
    [EstimacionCostoTorta, estimaciones],
    [DetallePedido, repo()],
    [PisoTorta, repo()],
  ]);
  const manager = {
    getRepository: (entidad: unknown) => porEntidad.get(entidad),
    query: jest.fn(),
  };
  const produccion = {
    crearOrden: jest.fn().mockResolvedValue({ id: 'o1' }),
    eliminarOrden: jest.fn(),
  };
  const insumos = { reservarAlCrear: jest.fn() };
  const reservas = {
    eliminarDelPedido: jest.fn(),
    liberar: jest.fn(),
    consumir: jest.fn(),
  };
  const servicio = new PedidosService(
    Object.assign(pedidos, { manager }) as unknown as Repository<Pedido>,
    produccion as unknown as ProduccionService,
    insumos as unknown as InsumosDelPedidoService,
    reservas as unknown as ReservasInsumoService,
  );
  /** Lo que devuelve la próxima consulta armada con el constructor. */
  const consultar = (resultados: Record<string, unknown>) => {
    const consulta = consultaSimulada(resultados);
    pedidos.createQueryBuilder.mockReturnValue(consulta.builder);
    return consulta;
  };
  return {
    servicio,
    manager: manager as unknown as EntityManager,
    query: manager.query,
    pedidos,
    cambios,
    estimaciones,
    produccion,
    insumos,
    reservas,
    consultar,
  };
}

const datosPresenciales: DatosPedidoPresencial = {
  clienteId: 'c1',
  tipoPedido: 'Torta',
  cubierta: 'Crema',
  tematica: null,
  dedicatoria: null,
  fechaEntregaComprometida: DESPUES,
  montoTotal: 1000,
  montoSena: 500,
  porcentajeSena: 50,
  plazoCancelacionHoras: 24,
  estimacion: { horasManoObra: 4 } as never,
  pisos: [{ pesoKg: 2 } as never],
  lineas: [
    { productoId: 'p', modalidadId: 'm', cantidad: 6, precioUnitario: 10 },
  ],
  usuarioId: 'u1',
  ahora: AHORA,
};

describe('PedidosService: crear', () => {
  it('el pedido del local nace señado, con estimación, reservas y orden', async () => {
    const t = armar();

    const { orden } = await t.servicio.crearPresencial(
      t.manager,
      datosPresenciales,
    );

    expect(t.pedidos.save).toHaveBeenCalledWith(
      expect.objectContaining({
        canalOrigen: 'Presencial',
        fechaAcreditacionSena: AHORA,
        pisos: [expect.objectContaining({ numeroPiso: 1, pesoKg: 2 })],
        detalles: [expect.objectContaining({ cantidad: 6 })],
      }),
    );
    expect(t.estimaciones.save).toHaveBeenCalledWith(
      expect.objectContaining({ horasManoObra: 4, usuario: null }),
    );
    expect(t.insumos.reservarAlCrear).toHaveBeenCalledWith(t.manager, 'pe1');
    expect(t.cambios.save).toHaveBeenCalledWith(
      expect.objectContaining({ usuario: { id: 'u1' } }),
    );
    expect(orden).toEqual({ id: 'o1' });
  });

  it('la compra online queda apartada, sin orden ni estimación si no hay torta', async () => {
    const t = armar();
    const datos: DatosPedidoOnline = {
      ...datosPresenciales,
      estimacion: null,
      imagenesReferencia: ['foto'],
      fechaLimiteSena: DESPUES,
    };

    await t.servicio.crearApartado(t.manager, datos);

    expect(t.pedidos.save).toHaveBeenCalledWith(
      expect.objectContaining({
        canalOrigen: 'Online',
        imagenesReferencia: ['foto'],
        fechaLimiteSena: DESPUES,
        fechaAcreditacionSena: null,
      }),
    );
    expect(t.estimaciones.save).not.toHaveBeenCalled();
    expect(t.produccion.crearOrden).not.toHaveBeenCalled();
  });
});

describe('PedidosService: pedidos apartados', () => {
  it('bloquea al cliente y dice si un pedido está apartado', async () => {
    const t = armar();

    await t.servicio.bloquearAlCliente(t.manager, 'c1');
    await expect(t.servicio.esApartado('pe1')).resolves.toBe(true);

    expect(t.query).toHaveBeenCalledWith(expect.any(String), [
      'pedido-personalizado:c1',
    ]);
  });

  it('lista los apartados del cliente', async () => {
    const t = armar();
    t.pedidos.find.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);

    await expect(
      t.servicio.apartadosDelCliente(t.manager, 'c1'),
    ).resolves.toEqual(['a', 'b']);
  });

  it.each([
    ['ya señado', 'Senado', {}, true, false, false],
    ['de una solicitud vieja', 'PendienteDeSena', {}, false, false, false],
    ['si se pide aunque no venció', 'PendienteDeSena', {}, true, true, true],
    ['sin plazo', 'PendienteDeSena', {}, true, false, false],
    [
      'vencido',
      'PendienteDeSena',
      { fechaLimiteSena: ANTES },
      true,
      false,
      true,
    ],
    [
      'en plazo',
      'PendienteDeSena',
      { fechaLimiteSena: DESPUES },
      true,
      false,
      false,
    ],
  ])(
    'decide si descarta uno %s',
    async (_caso, estado, datos, sinSolicitud, aunque, esperado) => {
      const t = armar();
      t.consultar({ getOne: enEstado(estado, datos) });
      t.pedidos.exists.mockResolvedValue(sinSolicitud);

      await expect(
        t.servicio.tomarApartadoParaDescartar(t.manager, 'pe1', AHORA, aunque),
      ).resolves.toBe(esperado);
    },
  );

  it('falla si el pedido a bloquear no existe', async () => {
    const t = armar();
    t.consultar({ getOne: null });

    await expect(
      t.servicio.tomarApartadoParaDescartar(t.manager, 'x', AHORA, false),
    ).rejects.toThrow('El pedido x no existe.');
  });

  it('lo borra con sus reservas y puede extender la espera', async () => {
    const t = armar();

    await t.servicio.eliminarApartado(t.manager, 'pe1');
    await t.servicio.extenderApartado(t.manager, 'pe1', DESPUES);

    expect(t.reservas.eliminarDelPedido).toHaveBeenCalledWith(t.manager, 'pe1');
    expect(t.pedidos.delete).toHaveBeenCalledWith('pe1');
    expect(t.pedidos.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'pe1' }),
      { fechaLimiteSena: DESPUES },
    );
  });
});

describe('PedidosService: consultas', () => {
  it('cuenta y lista por semana de retiro y por cliente', async () => {
    const t = armar();

    await t.servicio.contarConRetiroEntre('2026-11-16', '2026-11-22');
    await t.servicio.listarActivosConRetiroEntre('2026-11-16', '2026-11-22');
    await t.servicio.listarParaReporteDeCapacidad('2026-11-16', '2026-11-22', [
      'Senado',
    ]);
    await t.servicio.listarParaReporteDeCapacidad(
      '2026-11-16',
      '2026-11-22',
      ['Senado'],
      'c1',
    );
    await t.servicio.contarActivosDelCliente(t.manager, 'c1');
    await t.servicio.contarDelClienteEnEstados('c1', ['Senado']);
    await t.servicio.contarConProductoEnEstados('p1', ['Senado']);
    await t.servicio.buscarPorId('pe1');
    await t.servicio.buscarDeSolicitud('s1');
    await t.servicio.buscarDelCliente('pe1', 'c1');
    await t.servicio.entregadosDelCliente('c1');
    await t.servicio.listarConSenaVencida(AHORA, 5);

    expect(t.pedidos.count).toHaveBeenCalledTimes(4);
    expect(t.pedidos.findOne).toHaveBeenCalledTimes(3);
    expect(t.pedidos.find).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 5 }),
    );
    expect(t.pedidos.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ cliente: { id: 'c1' } }),
      }),
    );
  });

  it.each(['entregadosEntre', 'canceladosEntre'] as const)(
    '%s solo busca el detalle si hubo cambios en el período',
    async (metodo) => {
      const t = armar();
      t.consultar({ getRawMany: [] });
      await expect(t.servicio[metodo](ANTES, DESPUES)).resolves.toEqual([]);
      expect(t.pedidos.find).not.toHaveBeenCalled();

      t.consultar({ getRawMany: [{ id: 'pe1' }] });
      t.pedidos.find.mockResolvedValue([{ id: 'pe1' }]);
      await expect(t.servicio[metodo](ANTES, DESPUES)).resolves.toEqual([
        { id: 'pe1' },
      ]);
    },
  );

  it('da la última seña del cliente, o nada', async () => {
    const t = armar();
    t.consultar({ getRawOne: { ultima: ANTES } });
    await expect(t.servicio.ultimaSenaDelCliente('c1')).resolves.toBe(ANTES);

    t.consultar({ getRawOne: undefined });
    await expect(
      t.servicio.ultimaSenaDelCliente('c1', t.manager),
    ).resolves.toBeNull();
  });

  it('sin clientes no consulta para la campaña', async () => {
    const t = armar();

    await expect(
      t.servicio.comprasDeClientes([], ANTES, DESPUES),
    ).resolves.toEqual([]);
    await expect(
      t.servicio.unidadesPorCategoriaDeClientes([]),
    ).resolves.toEqual([]);
    await expect(t.servicio.comprasPorCliente([])).resolves.toEqual(new Map());
    expect(t.pedidos.find).not.toHaveBeenCalled();
  });

  it('arma las compras de los clientes para la campaña', async () => {
    const t = armar();
    t.pedidos.find.mockResolvedValue([
      {
        cliente: { id: 'c1' },
        fechaAcreditacionSena: ANTES,
        montoTotal: 100,
        numeroPedido: 15,
      },
    ]);
    await expect(
      t.servicio.comprasDeClientes(['c1'], ANTES, DESPUES),
    ).resolves.toEqual([
      {
        clienteId: 'c1',
        fechaHora: ANTES,
        monto: 100,
        comprobante: 'Pedido N° 15',
      },
    ]);

    t.consultar({ getRawMany: [{ clienteId: 'c1', unidades: '12' }] });
    await expect(
      t.servicio.unidadesPorCategoriaDeClientes(['c1']),
    ).resolves.toEqual([{ clienteId: 'c1', unidades: 12 }]);

    t.consultar({ getRawMany: [{ clienteId: 'c1', compras: '2' }] });
    await expect(t.servicio.comprasPorCliente(['c1'])).resolves.toEqual(
      new Map([['c1', 2]]),
    );
  });

  it('en la lista del cliente no aparecen los apartados', async () => {
    const t = armar();
    t.pedidos.find.mockResolvedValue([
      enEstado('PendienteDeSena', { id: 'apartado' }),
      enEstado('PendienteDeSena', { id: 'viejo', solicitud: {} }),
      enEstado('Senado', { id: 'senado' }),
    ]);

    const lista = await t.servicio.listarDelCliente('c1');

    expect(lista.map((p) => p.id)).toEqual(['viejo', 'senado']);
  });
});

describe('PedidosService: cobrar la seña y el saldo', () => {
  it.each([
    [null, 'No encontramos ese pedido.'],
    [enEstado('Cancelado'), 'se canceló'],
    [enEstado('Senado'), 'ya fue pagada'],
    [
      enEstado('PendienteDeSena', { fechaLimiteSena: ANTES }),
      'Podés armarlo de nuevo',
    ],
    [
      enEstado('PendienteDeSena', { fechaLimiteSena: ANTES, solicitud: {} }),
      'se va a cancelar',
    ],
  ])('no cobra la seña de %j', async (pedido, mensaje) => {
    const t = armar();
    t.consultar({ getOne: pedido });

    await expect(
      t.servicio.tomarParaCobrarSena(t.manager, 'pe1', 'c1', AHORA),
    ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
  });

  it('entrega el pedido que espera la seña dentro del plazo', async () => {
    const t = armar();
    t.consultar({
      getOne: enEstado('PendienteDeSena', { fechaLimiteSena: DESPUES }),
    });

    await expect(
      t.servicio.tomarParaCobrarSena(t.manager, 'pe1', 'c1', AHORA),
    ).resolves.toMatchObject({ id: 'pe1' });
  });

  it.each([
    [null, 'No encontramos ese pedido.'],
    [enEstado('Cancelado'), 'no hay saldo'],
    [enEstado('Entregado'), 'ya se entregó'],
    [enEstado('Senado'), 'listo para retirar'],
  ])('no cobra online el saldo de %j', async (pedido, mensaje) => {
    const t = armar();
    t.consultar({ getOne: pedido });

    await expect(
      t.servicio.tomarParaCobrarSaldo(t.manager, 'pe1', 'c1'),
    ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
  });

  it('cobra el saldo de un pedido listo, si queda', async () => {
    const t = armar();
    t.consultar({ getOne: enEstado('ListoParaEntrega') });
    t.pedidos.findOneOrFail.mockResolvedValue({ montoTotal: 100, pagos: [] });

    await expect(
      t.servicio.tomarParaCobrarSaldo(t.manager, 'pe1', 'c1'),
    ).resolves.toMatchObject({ saldo: 100 });

    t.pedidos.findOneOrFail.mockResolvedValue({ montoTotal: 0, pagos: [] });
    await expect(
      t.servicio.tomarParaCobrarSaldo(t.manager, 'pe1', 'c1'),
    ).rejects.toMatchObject({
      mensaje: 'El saldo de este pedido ya está pagado.',
    });
  });

  it('acredita la seña una sola vez', async () => {
    const t = armar();
    t.consultar({ getOne: enEstado('Senado') });

    await expect(
      t.servicio.acreditarSena(t.manager, 'pe1', AHORA),
    ).resolves.toMatchObject({ acreditada: false, orden: null });
    expect(t.pedidos.update).not.toHaveBeenCalled();

    t.consultar({ getOne: enEstado('PendienteDeSena') });
    await expect(
      t.servicio.acreditarSena(t.manager, 'pe1', AHORA),
    ).resolves.toMatchObject({ acreditada: true, orden: { id: 'o1' } });
    expect(t.cambios.save).toHaveBeenCalledWith(
      expect.objectContaining({ usuario: null }),
    );
  });
});

describe('PedidosService: cancelar y cambiar de estado', () => {
  it.each([
    ['ya señado', enEstado('Senado', { fechaLimiteSena: ANTES })],
    ['sin plazo', enEstado('PendienteDeSena')],
    ['en plazo', enEstado('PendienteDeSena', { fechaLimiteSena: DESPUES })],
  ])('no cancela por seña impaga uno %s', async (_caso, pedido) => {
    const t = armar();
    t.consultar({ getOne: pedido });

    await expect(
      t.servicio.cancelarPorSenaImpaga(t.manager, 'pe1', AHORA),
    ).resolves.toBeNull();
  });

  it('cancela el de seña vencida y libera sus insumos', async () => {
    const t = armar();
    t.consultar({
      getOne: enEstado('PendienteDeSena', { fechaLimiteSena: ANTES }),
    });

    await t.servicio.cancelarPorSenaImpaga(t.manager, 'pe1', AHORA);

    expect(t.pedidos.update).toHaveBeenCalledWith(
      'pe1',
      expect.objectContaining({
        motivoCancelacion: 'No se pagó la seña a tiempo.',
      }),
    );
    expect(t.reservas.liberar).toHaveBeenCalledWith(t.manager, 'pe1');
  });

  const cancelar = (t: ReturnType<typeof armar>, visto: string) =>
    t.servicio.cancelarPorElCliente(
      t.manager,
      'pe1',
      'c1',
      'u1',
      AHORA,
      visto as never,
    );

  it.each([
    [null, 'Senado', 'No encontramos ese pedido.'],
    [enEstado('Cancelado'), 'Senado', 'ya está cancelado'],
    [enEstado('Senado'), 'PendienteDeSena', 'cambió mientras'],
    [
      enEstado('Senado', { plazoCancelacionHoras: 1 }),
      'Senado',
      'Ya pasó el plazo',
    ],
    [
      enEstado('Senado', { fechaAcreditacionSena: null }),
      'Senado',
      'Ya pasó el plazo',
    ],
    [enEstado('Entregado'), 'Entregado', 'ya fue entregado'],
    [enEstado('EnProduccion'), 'EnProduccion', 'entró en producción'],
  ])('el cliente no cancela %j', async (pedido, visto, mensaje) => {
    const t = armar();
    t.consultar({ getOne: pedido });

    await expect(cancelar(t, visto)).rejects.toMatchObject({
      mensaje: expect.stringContaining(mensaje),
    });
    expect(t.pedidos.update).not.toHaveBeenCalled();
  });

  it.each([
    ['PendienteDeSena', 'antes de pagar la seña'],
    ['Senado', 'La seña no se reintegra'],
  ])('el cliente cancela uno %s', async (estado, motivo) => {
    const t = armar();
    t.consultar({
      getOne: enEstado(estado, { plazoCancelacionHoras: 48 }),
    });

    await cancelar(t, estado);

    expect(t.pedidos.update).toHaveBeenCalledWith(
      'pe1',
      expect.objectContaining({
        motivoCancelacion: expect.stringContaining(motivo),
      }),
    );
    expect(t.produccion.eliminarOrden).toHaveBeenCalledWith(t.manager, 'pe1');
  });

  it('al entrar en producción consume los insumos a nombre de quien lo hace', async () => {
    const t = armar();

    await t.servicio.cambiarEstado(
      t.manager,
      'pe1',
      'EnProduccion',
      'u1',
      AHORA,
    );

    expect(t.reservas.consumir).toHaveBeenCalledWith(
      t.manager,
      'pe1',
      'u1',
      'Pedido N° 12',
    );
  });

  it('otros cambios, o sin usuario, no tocan las reservas', async () => {
    const t = armar();

    await t.servicio.cambiarEstado(
      t.manager,
      'pe1',
      'EnProduccion',
      null,
      AHORA,
    );
    await t.servicio.cambiarEstado(t.manager, 'pe1', 'Entregado', 'u1', AHORA, {
      motivoCancelacion: 'x',
    });
    await t.servicio.actualizarDatos(t.manager, 'pe1', { tematica: 'flores' });

    expect(t.reservas.consumir).not.toHaveBeenCalled();
    expect(t.reservas.liberar).not.toHaveBeenCalled();
    expect(t.pedidos.update).toHaveBeenLastCalledWith('pe1', {
      tematica: 'flores',
    });
  });
});

describe('PedidosService: bloquear', () => {
  it('toma el pedido con su estado, o nada', async () => {
    const t = armar();
    t.consultar({ getOne: enEstado('Senado') });

    await expect(
      t.servicio.bloquearPorId(t.manager, 'pe1'),
    ).resolves.toMatchObject({ id: 'pe1' });
  });
});
