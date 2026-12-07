import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import type { Insumo } from './entities/insumo.entity';
import { EstadoLote, type LoteInsumo } from './entities/lote-insumo.entity';
import type { UnidadMedida } from './entities/unidad-medida.entity';
import { InsumosService } from './insumos.service';
import { LotesService } from './lotes.service';

describe('InsumosService', () => {
  let repo: Record<string, jest.Mock>;
  let unidades: Record<string, jest.Mock>;
  let servicio: InsumosService;

  const armar = (resultados: Record<string, unknown> = {}) => {
    const consulta = consultaSimulada(resultados);
    repo.createQueryBuilder.mockReturnValue(consulta.builder);
    return consulta;
  };

  beforeEach(() => {
    repo = {
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve(d)),
      update: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      createQueryBuilder: jest.fn(),
    };
    unidades = { find: jest.fn(), findOneBy: jest.fn() };
    servicio = new InsumosService(
      repo as unknown as Repository<Insumo>,
      unidades as unknown as Repository<UnidadMedida>,
    );
  });

  it('crea, actualiza, busca y cambia proveedores', async () => {
    await servicio.crear({ nombre: 'Harina' });
    await servicio.actualizar('i1', { nombre: 'Azúcar' });
    await servicio.buscarPorId('i1');
    await servicio.cambiarProveedores('i1', []);

    expect(repo.update).toHaveBeenCalledWith('i1', { nombre: 'Azúcar' });
    expect(repo.save).toHaveBeenLastCalledWith({ id: 'i1', proveedores: [] });
    expect(repo.findOne).toHaveBeenCalled();
  });

  it.each(['listarPorIds', 'listarConProveedor'] as const)(
    '%s no consulta sin identificadores',
    async (metodo) => {
      await expect(servicio[metodo]([])).resolves.toEqual([]);
      expect(repo.find).not.toHaveBeenCalled();

      await servicio[metodo](['i1']);
      expect(repo.find).toHaveBeenCalled();
    },
  );

  it('busca el nombre sin distinguir mayúsculas', async () => {
    const consulta = armar();

    await servicio.buscarPorNombre('harina');

    expect(consulta.textos()).toContain(
      'LOWER(insumo.nombre) = LOWER(:nombre)',
    );
  });

  it('filtra por estado y texto, con paginado', async () => {
    const consulta = armar({ getManyAndCount: [['a'], 1] });

    await expect(
      servicio.buscar({ texto: 'har', activo: true, pagina: 2, limite: 10 }),
    ).resolves.toEqual({ filas: ['a'], total: 1 });
    expect(consulta.textos()).toEqual(
      expect.arrayContaining([
        'insumo.activo = :activo',
        "translate(lower(insumo.nombre), 'áéíóúü', 'aeiouu') LIKE :texto",
        "translate(lower(proveedor.nombre), 'áéíóúü', 'aeiouu') LIKE :texto",
      ]),
    );
  });

  it('sin filtros no agrega condiciones', async () => {
    const consulta = armar({ getManyAndCount: [[], 0] });

    await servicio.buscar({ pagina: 1, limite: 10 });

    expect(consulta.textos()).not.toContain('insumo.activo = :activo');
  });

  it('lista los insumos de un proveedor', async () => {
    armar({ getRawMany: [{ id: 'i1' }] });
    await servicio.listarDeProveedor('p1');
    expect(repo.find).toHaveBeenCalledTimes(1);

    armar({ getRawMany: [] });
    await expect(servicio.listarDeProveedor('p2')).resolves.toEqual([]);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  it('bloquea y cambia el estado dentro de la transacción', async () => {
    const consulta = consultaSimulada({ getOne: { id: 'i1' } });
    const interno = {
      createQueryBuilder: () => consulta.builder,
      update: jest.fn(),
    };
    const manager = {
      getRepository: () => interno,
    } as unknown as EntityManager;

    await expect(servicio.bloquear(manager, 'i1')).resolves.toEqual({
      id: 'i1',
    });
    await servicio.cambiarActivo('i1', false, manager);

    expect(interno.update).toHaveBeenCalledWith('i1', { activo: false });
  });

  it('lee las unidades de medida', async () => {
    await servicio.listarUnidades();
    await servicio.buscarUnidad('u1');

    expect(unidades.find).toHaveBeenCalled();
    expect(unidades.findOneBy).toHaveBeenCalledWith({ id: 'u1' });
  });
});

describe('LotesService', () => {
  const armar = (resultados: Record<string, unknown> = {}) => {
    const consulta = consultaSimulada(resultados);
    const repo = {
      createQueryBuilder: () => consulta.builder,
      existsBy: jest.fn().mockResolvedValue(true),
    };
    return {
      consulta,
      repo,
      servicio: new LotesService(repo as unknown as Repository<LoteInsumo>),
    };
  };

  it('sin insumos no consulta nada', async () => {
    const { servicio, consulta } = armar();

    await expect(servicio.stockPorInsumo([], 'hoy')).resolves.toEqual(
      new Map(),
    );
    await expect(servicio.precioVigentePorInsumo([])).resolves.toEqual(
      new Map(),
    );
    await expect(
      servicio.alertasDeVencimiento([], 'hoy', 'limite'),
    ).resolves.toEqual(new Map());
    expect(consulta.llamadas).toEqual([]);
  });

  it('calcula lo pagado por cada lote ingresado en el período', async () => {
    const { servicio, repo } = armar();
    const ingreso = new Date('2026-11-05T12:00:00Z');
    Object.assign(repo, {
      find: jest.fn().mockResolvedValue([
        {
          fechaIngreso: ingreso,
          cantidadInicial: 2.5,
          precioUnitarioCompra: 100.1,
        },
      ]),
    });

    await expect(servicio.comprasEntre(ingreso, ingreso)).resolves.toEqual([
      { fechaIngreso: ingreso, monto: 250.25 },
    ]);
  });

  it('convierte a número el stock y el precio', async () => {
    const { servicio } = armar({
      getRawMany: [{ insumoId: 'i1', stock: '2.500', precio: '10.50' }],
    });

    await expect(servicio.stockPorInsumo(['i1'], 'hoy')).resolves.toEqual(
      new Map([['i1', 2.5]]),
    );
    await expect(servicio.precioVigentePorInsumo(['i1'])).resolves.toEqual(
      new Map([['i1', 10.5]]),
    );
  });

  it('dice si el insumo tiene lotes y cuáles tienen saldo', async () => {
    const { servicio, consulta } = armar({ getMany: [] });

    await expect(servicio.tieneLotes('i1')).resolves.toBe(true);
    await servicio.lotesConSaldo('i1');

    expect(consulta.textos()).toContain('lote.cantidadRestante > 0');
  });

  it('informa las alertas de vencimiento por insumo', async () => {
    const { servicio } = armar({
      getRawMany: [{ insumoId: 'i1', vencidos: true, porVencer: false }],
    });

    await expect(
      servicio.alertasDeVencimiento(['i1'], 'hoy', 'limite'),
    ).resolves.toEqual(new Map([['i1', { porVencer: false, vencidos: true }]]));
  });

  it.each([
    [{ hoy: 'h', limite: 'l' }, null],
    [
      {
        hoy: 'h',
        limite: 'l',
        insumoId: 'i',
        proveedorId: 'p',
        vencidos: true,
      },
      'lote.fechaVencimiento < :hoy',
    ],
    [
      { hoy: 'h', limite: 'l', vencidos: false },
      'lote.fechaVencimiento >= :hoy',
    ],
  ])('filtra los lotes por vencer %j', async (criterio, condicion) => {
    const { servicio, consulta } = armar({ getMany: [] });

    await servicio.conVencimientoProximo(criterio);

    if (condicion) expect(consulta.textos()).toContain(condicion);
    else expect(consulta.textos()).not.toContain('insumo.id = :insumoId');
  });

  it('suma por insumo lo que acaba de vencer', async () => {
    const { servicio } = armar({
      execute: {
        raw: [
          { id: 'l1', insumoId: 'i1', cantidadRestante: '0.100' },
          { id: 'l2', insumoId: 'i1', cantidadRestante: '0.200' },
        ],
      },
    });

    await expect(servicio.marcarVencidos('hoy')).resolves.toEqual({
      cantidad: 2,
      saldoPorInsumo: new Map([['i1', 0.3]]),
      loteIds: ['l1', 'l2'],
    });
  });

  it('si no venció nada, no devuelve filas', async () => {
    const { servicio } = armar({ execute: {} });

    await expect(servicio.marcarVencidos('hoy')).resolves.toMatchObject({
      cantidad: 0,
    });
  });

  it('consume, bloquea, crea y mueve lotes dentro de la transacción', async () => {
    const { servicio } = armar();
    const consulta = consultaSimulada({ getMany: ['l'], getOne: 'uno' });
    const interno = {
      createQueryBuilder: () => consulta.builder,
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve(d)),
      update: jest.fn(),
    };
    const manager = {
      getRepository: () => interno,
    } as unknown as EntityManager;

    await expect(
      servicio.vigentesParaConsumir(manager, 'i1', 'hoy'),
    ).resolves.toEqual(['l']);
    await expect(servicio.bloquearLote(manager, 'l1')).resolves.toBe('uno');
    await servicio.crearLote(manager, { cantidadInicial: 1 });
    await servicio.actualizarLote(manager, 'l1', {
      cantidadRestante: 0,
      estado: EstadoLote.Agotado,
    });
    await servicio.registrarMovimiento(manager, { cantidad: 1 });

    expect(interno.save).toHaveBeenCalledTimes(2);
    expect(interno.update).toHaveBeenCalledWith('l1', expect.anything());
  });
});
