import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { EntityManager, Repository } from 'typeorm';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { InsumosService } from '../insumos/insumos.service';
import type { HistorialPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import { PreciosService } from '../precios/precios.service';
import type { ProductosService } from '../productos/productos.service';
import {
  BuscarElementoDto,
  ConsultarHistoricoDto,
} from './dto/consultar-historico.dto';
import { variacion } from './historico.calculos';
import { HistoricoPreciosController } from './historico-precios.controller';
import {
  HistoricoPreciosService,
  periodoDe,
} from './historico-precios.service';

describe('PreciosService', () => {
  const interno = {
    find: jest.fn().mockResolvedValue([]),
    update: jest.fn(),
    save: jest.fn(),
    create: jest.fn((d: object) => d),
  };
  const repo = {
    find: jest.fn(),
    manager: { getRepository: () => interno },
  };
  const manager = { getRepository: () => interno } as unknown as EntityManager;
  const servicio = new PreciosService(
    repo as unknown as Repository<HistorialPrecioProducto>,
  );
  const momento = new Date('2026-11-20');

  beforeEach(() => jest.clearAllMocks());

  it('cierra el precio anterior del insumo y abre el nuevo', async () => {
    await servicio.cambiarPrecioInsumo(
      manager,
      { insumo: { id: 'i' }, precioUnitario: 5 } as never,
      momento,
    );

    expect(interno.update).toHaveBeenCalledWith(expect.anything(), {
      fechaHasta: momento,
    });
    expect(interno.save).toHaveBeenCalledWith(
      expect.objectContaining({ fechaDesde: momento, fechaHasta: null }),
    );
  });

  it.each([
    ['u1', { id: 'u1' }],
    [null, null],
  ])('registra el precio hecho por %s', async (usuarioId, usuario) => {
    await servicio.registrarPresentacion(
      manager,
      { modalidad: { id: 'm' }, usuarioId } as never,
      momento,
    );

    expect(interno.save).toHaveBeenCalledWith(
      expect.objectContaining({ usuario }),
    );
  });

  it('sin presentaciones no consulta', async () => {
    await expect(servicio.vigentesDePresentaciones([])).resolves.toEqual(
      new Map(),
    );
    await expect(servicio.historialDePresentaciones([])).resolves.toEqual(
      new Map(),
    );
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('agrupa el precio vigente y el historial por presentación', async () => {
    const fila = {
      modalidad: { id: 'm' },
      costoTotal: 1,
      precioVenta: 2,
      fechaDesde: momento,
      fechaHasta: null,
    };
    repo.find.mockResolvedValue([fila, fila]);

    await expect(servicio.vigentesDePresentaciones(['m'])).resolves.toEqual(
      new Map([['m', { costoTotal: 1, precioVenta: 2 }]]),
    );
    const historial = await servicio.historialDePresentaciones(['m']);

    expect(historial.get('m')).toHaveLength(2);
  });

  it('lee el historial de un insumo y de una presentación', async () => {
    repo.find.mockResolvedValue([]);

    await servicio.historialDeInsumo('i');
    await servicio.historialDePresentacion('m');

    expect(interno.find).toHaveBeenCalled();
    expect(repo.find).toHaveBeenCalled();
  });
});

describe('HistoricoPreciosService', () => {
  const viejo = new Date('2026-01-10T12:00:00Z');
  const nuevo = new Date('2026-06-10T12:00:00Z');
  const periodo = { desde: '2026-01-01', hasta: '2026-12-01' };
  let precios: Record<string, jest.Mock>;
  let insumos: Record<string, jest.Mock>;
  let productos: Record<string, jest.Mock>;
  let servicio: HistoricoPreciosService;

  const tramos = (extra: object) => [
    {
      fechaDesde: viejo,
      fechaHasta: nuevo,
      usuario: null,
      precioUnitario: 10,
      precioVenta: 10,
      costoTotal: 5,
      ...extra,
    },
    {
      fechaDesde: nuevo,
      fechaHasta: null,
      usuario: { id: 'u1' },
      precioUnitario: 15,
      precioVenta: 20,
      costoTotal: 5,
      ...extra,
    },
    {
      fechaDesde: nuevo,
      fechaHasta: nuevo,
      usuario: { id: 'borrado' },
      precioUnitario: 15,
      precioVenta: 20,
      costoTotal: 5,
      ...extra,
    },
  ];

  beforeEach(() => {
    precios = {
      historialDeInsumo: jest
        .fn()
        .mockResolvedValue(tramos({ origen: 'CompraLote' })),
      historialDePresentacion: jest
        .fn()
        .mockResolvedValue(tramos({ motivo: 'Alta' })),
    };
    insumos = {
      buscar: jest.fn().mockResolvedValue({
        filas: [
          {
            id: 'i',
            nombre: 'Harina',
            activo: true,
            unidadMedida: { sigla: 'kg' },
          },
        ],
      }),
      buscarPorId: jest.fn().mockResolvedValue({
        id: 'i',
        nombre: 'Harina',
        unidadMedida: { sigla: 'kg' },
      }),
    };
    productos = {
      buscarConPresentaciones: jest.fn().mockResolvedValue([
        {
          id: 'p',
          nombre: 'Torta',
          activo: true,
          modalidades: [{ id: 'm', nombre: 'Entera', activo: true }],
        },
      ]),
      buscarPresentacion: jest.fn().mockResolvedValue({
        id: 'm',
        nombre: 'Entera',
        producto: { nombre: 'Torta' },
      }),
    };
    servicio = new HistoricoPreciosService(
      precios as unknown as PreciosService,
      insumos as unknown as InsumosService,
      productos as unknown as ProductosService,
      {
        nombresDeUsuarios: jest
          .fn()
          .mockResolvedValue(new Map([['u1', 'Vanesa']])),
      } as unknown as UsuariosService,
    );
  });

  it('busca insumos y productos', async () => {
    await expect(servicio.buscarInsumos({})).resolves.toEqual([
      { id: 'i', nombre: 'Harina', unidad: 'kg', activo: true },
    ]);
    const lista = await servicio.buscarProductos({});
    await servicio.buscarProductos({ texto: 'tor' });

    expect(lista[0].presentaciones).toHaveLength(1);
    expect(productos.buscarConPresentaciones).toHaveBeenCalledWith('', 20);
  });

  it('muestra el histórico de un insumo, lo nuevo primero', async () => {
    const historico = await servicio.deInsumo('i', periodo);

    expect(historico.vigente).toMatchObject({
      precioUnitario: 15,
      origenEtiqueta: 'Compra de lote',
      usuario: 'Vanesa',
      fechaHasta: null,
    });
    expect(historico.registros.map((r) => r.usuario)).toEqual([
      'Sistema',
      'Vanesa',
      'Sistema',
    ]);
    expect(historico.huboCambios).toBe(true);
  });

  it('muestra el histórico de una presentación', async () => {
    const historico = await servicio.dePresentacion('m', periodo);

    expect(historico.presentacion.nombre).toBe('Torta — Entera');
    expect(historico.vigente).toMatchObject({
      margen: 300,
      motivoEtiqueta: 'Alta',
    });
    expect(historico.registros).toHaveLength(3);
  });

  it('sin vigente y con códigos desconocidos los muestra tal cual', async () => {
    precios.historialDeInsumo.mockResolvedValue([
      tramos({ origen: 'Otro' })[0],
    ]);
    precios.historialDePresentacion.mockResolvedValue([
      tramos({ motivo: 'Otro' })[0],
    ]);

    const insumo = await servicio.deInsumo('i', periodo);
    const presentacion = await servicio.dePresentacion('m', periodo);

    expect(insumo.vigente).toBeNull();
    expect(insumo.registros[0].origenEtiqueta).toBe('Otro');
    expect(presentacion.vigente).toBeNull();
    expect(presentacion.registros[0].motivoEtiqueta).toBe('Otro');
  });

  it.each([
    ['deInsumo', () => insumos.buscarPorId, 'ese insumo'],
    ['dePresentacion', () => productos.buscarPresentacion, 'esa presentación'],
  ] as const)('%s avisa si no existe', async (metodo, doble, mensaje) => {
    doble().mockResolvedValue(null);

    await expect(servicio[metodo]('x', {})).rejects.toMatchObject({
      mensaje: expect.stringContaining(mensaje),
    });
  });

  it('por defecto mira el último año', () => {
    expect(periodoDe({}, '2026-11-20')).toMatchObject({
      desde: '2025-11-21',
      hasta: '2026-11-20',
    });
    expect(periodoDe({}).desde < periodoDe({}).hasta).toBe(true);
  });

  it('no acepta un período al revés', () => {
    expect(() =>
      periodoDe({ desde: '2026-02-01', hasta: '2026-01-01' }),
    ).toThrow();
  });

  it('con valor inicial cero no calcula porcentaje', () => {
    expect(variacion([0, 10])?.porcentaje).toBeNull();
  });

  it('el controlador delega y los datos se validan', async () => {
    const dobles = {
      buscarInsumos: jest.fn(),
      buscarProductos: jest.fn(),
      deInsumo: jest.fn(),
      dePresentacion: jest.fn(),
    };
    const controlador = new HistoricoPreciosController(
      dobles as unknown as HistoricoPreciosService,
    );

    await controlador.buscarInsumos({});
    await controlador.buscarProductos({});
    await controlador.deInsumo('i', {});
    await controlador.dePresentacion('m', {});

    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalledTimes(1);
    }
    for (const [clase, datos] of [
      [ConsultarHistoricoDto, { desde: 'x' }],
      [BuscarElementoDto, { texto: 1 }],
    ] as const) {
      await expect(
        validate(plainToInstance(clase as new () => object, datos)),
      ).resolves.toHaveLength(1);
    }
  });
});
