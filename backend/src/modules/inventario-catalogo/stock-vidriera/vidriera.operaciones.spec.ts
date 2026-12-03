import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import type { AvisosDeStockBajo } from '../insumos/avisos-stock-bajo';
import type { ConsumoInsumosService } from '../insumos/consumo-insumos.service';
import { TipoProducto } from '../productos/entities/producto.entity';
import type { ProductosService } from '../productos/productos.service';
import type { RecetasService } from '../recetas/recetas.service';
import { ConsultarExistenciasVidrieraDto } from './dto/consultar-existencias-vidriera.dto';
import {
  BuscarProductosParaProducirDto,
  RegistrarMermaDto,
  RegistrarProduccionDto,
} from './dto/produccion-vidriera.dto';
import type { StockVidriera } from './entities/stock-vidriera.entity';
import {
  desglosarStock,
  ExistenciasVidrieraService,
} from './existencias-vidriera.service';
import { MermasVidrieraService } from './mermas-vidriera.service';
import { ProduccionVidrieraService } from './produccion-vidriera.service';
import { StockVidrieraController } from './stock-vidriera.controller';
import { StockVidrieraService } from './stock-vidriera.service';

const transaccion = {
  transaction: (trabajo: (m: unknown) => unknown) =>
    trabajo({ getRepository: () => ({ save: jest.fn((d: object) => d) }) }),
} as unknown as DataSource;

const producto = (id: string, datos: object = {}) => ({
  id,
  nombre: id,
  unidadBase: 'porción',
  activo: true,
  vendeEnVidriera: true,
  tipoProducto: TipoProducto.Elaborado as TipoProducto,
  categoria: { nombre: 'Tortas' },
  componentes: [] as object[],
  modalidades: [
    { nombre: 'Porción', unidadesBase: 1, activo: true },
    { nombre: 'Entera', unidadesBase: 8, activo: true },
    { nombre: 'Vieja', unidadesBase: 4, activo: false },
  ],
  ...datos,
});

const escala = (datos: object = {}) => ({
  id: 'e1',
  unidadesRinde: 8,
  tiempoElaboracionHoras: 2,
  detalles: [
    {
      cantidadRequerida: 500,
      unidadMedida: { sigla: 'g' },
      insumo: { id: 'harina', unidadMedida: { sigla: 'kg' } },
    },
    {
      cantidadRequerida: 2,
      unidadMedida: { sigla: 'u' },
      insumo: { id: 'huevo', unidadMedida: { sigla: 'kg' } },
    },
  ],
  ...datos,
});

describe('ProduccionVidrieraService', () => {
  let productos: Record<string, jest.Mock>;
  let recetas: { deProductos: jest.Mock };
  let stock: Record<string, jest.Mock>;
  let consumo: Record<string, jest.Mock>;
  let servicio: ProduccionVidrieraService;

  beforeEach(() => {
    productos = {
      listarActivosDeVidriera: jest
        .fn()
        .mockResolvedValue([
          producto('Chocotorta'),
          producto('Sin receta'),
          producto('Sin cargar'),
          producto('Caja', { tipoProducto: TipoProducto.Compuesto }),
        ]),
      cargarCompleto: jest.fn().mockResolvedValue(producto('Chocotorta')),
    };
    recetas = {
      deProductos: jest.fn().mockResolvedValue(
        new Map([
          ['Chocotorta', { escalas: [escala()] }],
          ['Sin receta', { escalas: [] }],
        ]),
      ),
    };
    stock = {
      unidadesDisponibles: jest.fn().mockResolvedValue(new Map()),
      reponer: jest.fn(),
    };
    consumo = {
      verificar: jest.fn().mockResolvedValue([{ alcanza: true }]),
      consumir: jest
        .fn()
        .mockResolvedValue({ avisos: ['bajo'], insumosBajoMinimo: ['h'] }),
    };
    servicio = new ProduccionVidrieraService(
      transaccion,
      productos as unknown as ProductosService,
      recetas as unknown as RecetasService,
      stock as unknown as StockVidrieraService,
      consumo as unknown as ConsumoInsumosService,
      {
        notificar: jest.fn().mockResolvedValue(['pedida']),
      } as unknown as AvisosDeStockBajo,
    );
  });

  const datos = {
    productoId: 'Chocotorta',
    escalaId: 'e1',
    cantidadEscalas: 2,
  };

  it.each([undefined, 'CHOCO'])(
    'ofrece los elaborados con receta (búsqueda %s)',
    async (busqueda) => {
      const lista = await servicio.productosParaProducir({ busqueda });

      expect(lista).toEqual([
        expect.objectContaining({ id: 'Chocotorta', stock: 0 }),
      ]);
      expect(lista[0].escalas).toHaveLength(1);
    },
  );

  it('calcula los insumos convertidos a su unidad', async () => {
    const calculo = await servicio.calcular(datos);

    expect(calculo).toMatchObject({
      unidadesAAgregar: 16,
      sePuedeRegistrar: true,
    });
    expect(consumo.verificar).toHaveBeenCalledWith([
      { insumoId: 'harina', cantidad: 1 },
      { insumoId: 'huevo', cantidad: 4 },
    ]);
  });

  it('registra, repone el stock y junta los avisos', async () => {
    stock.unidadesDisponibles.mockResolvedValue(new Map([['Chocotorta', 17]]));

    const registrada = await servicio.registrar(datos, 'u1');

    expect(registrada).toEqual({
      unidadesAgregadas: 16,
      stockNuevo: 17,
      desglose: [
        { presentacion: 'Entera', cantidad: 2 },
        { presentacion: 'Porción', cantidad: 1 },
      ],
      avisos: ['bajo', 'pedida'],
    });
  });

  it('sin stock informado queda en cero', async () => {
    await expect(servicio.registrar(datos, 'u1')).resolves.toMatchObject({
      stockNuevo: 0,
    });
  });

  it.each([
    null,
    producto('x', { activo: false }),
    producto('x', { vendeEnVidriera: false }),
    producto('x', { tipoProducto: TipoProducto.Compuesto }),
  ])('no produce %#', async (encontrado) => {
    productos.cargarCompleto.mockResolvedValue(encontrado);

    await expect(servicio.calcular(datos)).rejects.toMatchObject({
      campo: 'productoId',
    });
  });

  it.each([new Map(), new Map([['Chocotorta', { escalas: [] }]])])(
    'exige una escala de su receta (%#)',
    async (porProducto) => {
      recetas.deProductos.mockResolvedValue(porProducto);

      await expect(servicio.calcular(datos)).rejects.toMatchObject({
        campo: 'escalaId',
      });
    },
  );

  it('no produce con una escala sin insumos', async () => {
    recetas.deProductos.mockResolvedValue(
      new Map([['Chocotorta', { escalas: [escala({ detalles: [] })] }]]),
    );

    await expect(servicio.calcular(datos)).rejects.toMatchObject({
      mensaje: expect.stringContaining('no tiene insumos'),
    });
  });
});

describe('MermasVidrieraService', () => {
  let productos: { cargarCompleto: jest.Mock };
  let stock: Record<string, jest.Mock>;
  let servicio: MermasVidrieraService;

  beforeEach(() => {
    productos = {
      cargarCompleto: jest.fn().mockResolvedValue(producto('Chocotorta')),
    };
    stock = {
      descontar: jest.fn().mockResolvedValue([]),
      unidadesDisponibles: jest
        .fn()
        .mockResolvedValue(new Map([['Chocotorta', 8]])),
    };
    servicio = new MermasVidrieraService(
      transaccion,
      productos as unknown as ProductosService,
      stock as unknown as StockVidrieraService,
    );
  });

  const merma = () =>
    servicio.registrar(
      { productoId: 'Chocotorta', cantidad: 2, motivo: 'se cayó' },
      'u1',
    );

  it('descuenta y muestra lo que queda', async () => {
    await expect(merma()).resolves.toEqual({
      stockNuevo: 8,
      desglose: [{ presentacion: 'Entera', cantidad: 1 }],
    });
  });

  it('sin stock informado queda en cero', async () => {
    stock.unidadesDisponibles.mockResolvedValue(new Map());

    await expect(merma()).resolves.toEqual({ stockNuevo: 0, desglose: [] });
  });

  it.each([
    [null, 'productoId'],
    [producto('x', { activo: false }), 'productoId'],
    [producto('x', { vendeEnVidriera: false }), 'productoId'],
    [producto('x', { tipoProducto: TipoProducto.Compuesto }), 'productoId'],
  ])('rechaza el producto %#', async (encontrado, campo) => {
    productos.cargarCompleto.mockResolvedValue(encontrado);

    await expect(merma()).rejects.toMatchObject({ campo });
  });

  it('no acepta una merma mayor al stock', async () => {
    stock.descontar.mockResolvedValue([{ disponibles: 1 }]);

    await expect(merma()).rejects.toMatchObject({
      campo: 'cantidad',
      mensaje: expect.stringContaining('hay 1 porción'),
    });
  });
});

describe('Existencias de vidriera', () => {
  const servicio = new ExistenciasVidrieraService(
    {
      listarActivosDeVidriera: jest
        .fn()
        .mockResolvedValue([
          producto('Torta'),
          producto('Alfajor'),
          producto('Muffin', { componentes: [{}] }),
        ]),
    } as unknown as ProductosService,
    {
      unidadesDisponibles: jest.fn().mockResolvedValue(new Map([['Torta', 9]])),
    } as unknown as StockVidrieraService,
  );

  it('muestra primero lo agotado', async () => {
    const filas = await servicio.consultar({});

    expect(filas.map((f) => [f.id, f.semaforo])).toEqual([
      ['Alfajor', 'Rojo'],
      ['Muffin', 'Rojo'],
      ['Torta', 'Verde'],
    ]);
    expect(filas[1].esCompuesto).toBe(true);
  });

  it('filtra por texto y semáforo', async () => {
    await expect(
      servicio.consultar({ busqueda: 'TOR', semaforo: 'Verde' }),
    ).resolves.toHaveLength(1);
    await expect(
      servicio.consultar({ semaforo: 'Verde' }),
    ).resolves.toHaveLength(1);
  });

  it('no desglosa lo que no alcanza para una presentación', () => {
    expect(desglosarStock(3, [{ nombre: 'Docena', unidadesBase: 12 }])).toEqual(
      [],
    );
  });
});

describe('StockVidrieraService: verificar y reponer', () => {
  const elaborado = producto('p1') as never;
  const caja = producto('caja', {
    tipoProducto: TipoProducto.Compuesto,
    componentes: [{ cantidad: 2, componente: { id: 'p2', activo: true } }],
  }) as never;
  let filas: { productoId: string; cantidadDisponible: number }[];
  let repo: Record<string, jest.Mock>;
  let manager: EntityManager;
  let servicio: StockVidrieraService;

  beforeEach(() => {
    filas = [{ productoId: 'p1', cantidadDisponible: 3 }];
    repo = {
      find: jest.fn(() => Promise.resolve(filas)),
      create: jest.fn((d: object) => ({ ...d })),
      save: jest.fn(),
    };
    manager = { getRepository: () => repo } as unknown as EntityManager;
    servicio = new StockVidrieraService(
      repo as unknown as Repository<StockVidriera>,
    );
  });

  it('informa lo que falta, también de los componentes', async () => {
    await expect(
      servicio.verificar([
        { producto: elaborado, unidades: 2 },
        { producto: caja, unidades: 1 },
      ]),
    ).resolves.toEqual([{ productoId: 'p2', necesarias: 2, disponibles: 0 }]);
  });

  it('un componente sin stock deja la caja en cero', async () => {
    await expect(servicio.unidadesDisponibles([caja])).resolves.toEqual(
      new Map([['caja', 0]]),
    );
  });

  it('repone sobre lo que había o crea la fila', async () => {
    await servicio.reponer(manager, [
      { producto: elaborado, unidades: 2 },
      { producto: caja, unidades: 1 },
    ]);

    expect(repo.save.mock.calls.map(([f]) => f.cantidadDisponible)).toEqual([
      5, 2,
    ]);
  });

  it('sin consumos no toca nada', async () => {
    await servicio.reponer(manager, []);

    expect(repo.find).not.toHaveBeenCalled();
  });
});

describe('Vidriera: controlador y datos de entrada', () => {
  it('delega en cada servicio', async () => {
    const existencias = { consultar: jest.fn() };
    const produccion = {
      productosParaProducir: jest.fn(),
      calcular: jest.fn(),
      registrar: jest.fn(),
    };
    const mermas = { registrar: jest.fn() };
    const controlador = new StockVidrieraController(
      existencias as unknown as ExistenciasVidrieraService,
      produccion as unknown as ProduccionVidrieraService,
      mermas as unknown as MermasVidrieraService,
    );
    const nada = {} as never;
    const usuario = { id: 'u1' } as never;

    await controlador.consultar(nada);
    await controlador.productosParaProducir(nada);
    await controlador.calcularProduccion(nada);
    await controlador.registrarProduccion(nada, usuario);
    await controlador.registrarMerma(nada, usuario);

    expect(produccion.registrar).toHaveBeenCalledWith(nada, 'u1');
    expect(mermas.registrar).toHaveBeenCalledWith(nada, 'u1');
  });

  it.each([
    [ConsultarExistenciasVidrieraDto, { semaforo: 'x' }, 'semaforo'],
    [BuscarProductosParaProducirDto, { busqueda: 1 }, 'busqueda'],
    [RegistrarProduccionDto, { cantidadEscalas: 0 }, 'cantidadEscalas'],
    [RegistrarMermaDto, { cantidad: 0, motivo: ' ' }, 'motivo'],
  ])('%p rechaza %j', async (clase: new () => object, datos, campo) => {
    const errores = await validate(plainToInstance(clase, datos));

    expect(errores.map((e) => e.property)).toContain(campo);
  });
});
