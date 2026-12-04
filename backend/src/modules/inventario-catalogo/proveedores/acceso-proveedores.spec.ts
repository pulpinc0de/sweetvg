import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { promediarCalificaciones } from './calificaciones.calculos';
import type { InsumosService } from '../insumos/insumos.service';
import { BuscarProveedoresDto } from './dto/buscar-proveedores.dto';
import { DarDeBajaProveedorDto } from './dto/dar-de-baja-proveedor.dto';
import { ModificarProveedorDto } from './dto/modificar-proveedor.dto';
import { RegistrarProveedorDto } from './dto/registrar-proveedor.dto';
import type { Proveedor } from './entities/proveedor.entity';
import type { RondaCotizacion } from './entities/ronda-cotizacion.entity';
import type { SolicitudCotizacion } from './entities/solicitud-cotizacion.entity';
import { GestionProveedoresService } from './gestion-proveedores.service';
import { ProveedoresController } from './proveedores.controller';
import { ProveedoresService } from './proveedores.service';
import { RondasCotizacionDatosService } from './rondas-cotizacion-datos.service';
import { SolicitudesCotizacionService } from './solicitudes-cotizacion.service';

const repo = () => ({
  find: jest.fn().mockResolvedValue([]),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  findAndCount: jest.fn(),
  count: jest.fn(),
  create: jest.fn((d: object) => d),
  save: jest.fn((d: object) => Promise.resolve(d)),
  update: jest.fn(),
  createQueryBuilder: jest.fn(),
  manager: {} as object,
});

const transaccion = (consulta = consultaSimulada({ getOne: null })) => {
  const interno = { ...repo(), createQueryBuilder: () => consulta.builder };
  return {
    interno,
    manager: { getRepository: () => interno } as unknown as EntityManager,
  };
};

describe('ProveedoresService', () => {
  const proveedores = repo();
  const servicio = new ProveedoresService(
    proveedores as unknown as Repository<Proveedor>,
  );

  it('crea, actualiza y busca', async () => {
    await servicio.crear({ nombre: 'Molino' } as never);
    await servicio.actualizar('p', { nombre: 'x' });
    await servicio.buscarPorId('p');
    await servicio.buscarPorEmail('a@x.test');
    proveedores.createQueryBuilder.mockReturnValue(
      consultaSimulada({ getOne: null }).builder,
    );
    await servicio.buscarPorNombre('molino');

    expect(proveedores.update).toHaveBeenCalledWith('p', { nombre: 'x' });
    expect(proveedores.findOneBy).toHaveBeenCalledTimes(2);
  });

  it.each([
    [{}, 0],
    [{ activo: true, texto: 'mo' }, 2],
  ])('busca con %j', async (filtros, condiciones) => {
    const consulta = consultaSimulada({ getManyAndCount: [[], 0] });
    proveedores.createQueryBuilder.mockReturnValue(consulta.builder);

    await servicio.buscar({ ...filtros, pagina: 1, limite: 10 });

    expect(
      consulta.llamadas.filter(([metodo]) => metodo === 'andWhere'),
    ).toHaveLength(condiciones);
  });

  it('bloquea y cambia el estado en la transacción', async () => {
    const { manager, interno } = transaccion();

    await servicio.bloquear(manager, 'p');
    await servicio.cambiarActivo('p', false, manager);

    expect(interno.update).toHaveBeenCalledWith('p', { activo: false });
  });
});

describe('SolicitudesCotizacionService', () => {
  const solicitudes = repo();
  const servicio = new SolicitudesCotizacionService(
    solicitudes as unknown as Repository<SolicitudCotizacion>,
  );

  it('nace como no enviada, con su detalle', async () => {
    await servicio.crear({
      items: [{ insumo: { id: 'i' }, cantidadSolicitada: 3 }],
    } as never);

    expect(solicitudes.save.mock.calls[0][0]).toMatchObject({
      estado: 'ErrorEnvio',
      rutaPdf: null,
      detalles: [{ cantidadSolicitada: 3 }],
    });
  });

  it.each([
    [{}, 0],
    [
      {
        proveedorId: 'p',
        desde: new Date(),
        hasta: new Date(),
        estado: 'Enviada' as const,
      },
      4,
    ],
  ])('lista con %j', async (filtros, condiciones) => {
    const consulta = consultaSimulada({ getMany: [] });
    solicitudes.createQueryBuilder.mockReturnValue(consulta.builder);

    await servicio.listar(filtros);

    expect(
      consulta.llamadas.filter(([metodo]) => metodo === 'andWhere'),
    ).toHaveLength(condiciones);
  });

  it('dice si hay alguna, la carga y la actualiza', async () => {
    solicitudes.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(servicio.hayAlguna()).resolves.toBe(true);
    await expect(servicio.hayAlguna()).resolves.toBe(false);
    await servicio.buscarCompleta('s');
    await servicio.actualizar('s', { estado: 'Enviada' });

    expect(solicitudes.findOne).toHaveBeenCalled();
    expect(solicitudes.update).toHaveBeenCalledWith('s', {
      estado: 'Enviada',
    });
  });
});

describe('RondasCotizacionDatosService', () => {
  let rondas: ReturnType<typeof repo>;
  let solicitudes: ReturnType<typeof repo>;
  let servicio: RondasCotizacionDatosService;

  beforeEach(() => {
    rondas = repo();
    solicitudes = repo();
    rondas.manager = { getRepository: () => rondas };
    servicio = new RondasCotizacionDatosService(
      rondas as unknown as Repository<RondaCotizacion>,
      solicitudes as unknown as Repository<SolicitudCotizacion>,
    );
  });

  it('crea la ronda abierta y la carga completa', async () => {
    await servicio.crearRonda(new Date());
    await servicio.buscarCompleta('r');
    await servicio.buscarPorToken('t');
    await servicio.buscarSolicitud('s');

    expect(rondas.save.mock.calls[0][0]).toMatchObject({ estado: 'Abierta' });
    expect(rondas.findOne).toHaveBeenCalled();
    expect(solicitudes.findOne).toHaveBeenCalledTimes(2);
  });

  it('pagina las rondas', async () => {
    rondas.findAndCount.mockResolvedValueOnce([[], 0]);
    await expect(servicio.listar(1, 10)).resolves.toEqual({
      filas: [],
      total: 0,
    });
    expect(rondas.find).not.toHaveBeenCalled();

    rondas.findAndCount.mockResolvedValueOnce([[{ id: 'r' }], 1]);
    await servicio.listar(2, 10);
    expect(rondas.find).toHaveBeenCalled();
  });

  it('busca las abiertas que vencieron', async () => {
    rondas.createQueryBuilder.mockReturnValue(
      consultaSimulada({ getRawMany: [{ id: 'r' }] }).builder,
    );

    await expect(servicio.abiertasVencidas(new Date())).resolves.toEqual(['r']);
  });

  it('guarda respuestas, adjudicación, estados y encargo', async () => {
    const { manager, interno } = transaccion();

    await servicio.bloquear(manager, 'r');
    await servicio.guardarRespuesta(
      manager,
      's',
      [{ detalleId: 'd', precioUnitarioCotizado: 1, cantidadOfrecida: 2 }],
      new Date(),
    );
    await servicio.marcarVencidasSinRespuesta(manager, 'r');
    await servicio.guardarAdjudicacion(manager, new Map([['d', 2]]));
    await servicio.cambiarEstadoRonda(manager, 'r', 'Cerrada', new Date());
    await servicio.cambiarEstadoRonda(manager, 'r', 'Encargada');
    await servicio.marcarEncargo(manager, 's', new Date());

    expect(interno.update).toHaveBeenCalledTimes(7);
    expect(interno.update).toHaveBeenCalledWith('r', { estado: 'Encargada' });
  });

  it('renueva el enlace, cambia el estado y califica', async () => {
    await servicio.renovarEnlace('s', 't', new Date());
    await servicio.actualizarEstado('s', 'Enviada');
    await servicio.calificar(
      's',
      { despacho: 5, precio: 4, calidad: 3 },
      new Date(),
    );

    expect(solicitudes.update).toHaveBeenLastCalledWith(
      's',
      expect.objectContaining({ calificacionDespacho: 5 }),
    );
  });

  it.each([undefined, ['p']])(
    'lee las calificaciones (proveedores %j)',
    async (ids) => {
      solicitudes.find.mockResolvedValue([
        {
          proveedor: { id: 'p' },
          calificacionDespacho: 5,
          calificacionPrecio: 4,
          calificacionCalidad: 3,
        },
      ]);

      await expect(servicio.calificaciones(ids)).resolves.toEqual([
        { proveedorId: 'p', despacho: 5, precio: 4, calidad: 3 },
      ]);
    },
  );
});

describe('Proveedores: consultas, controlador y datos', () => {
  const proveedor = (activo: boolean) => ({
    id: 'p',
    nombre: 'Molino',
    activo,
  });
  const proveedores = {
    buscar: jest.fn().mockResolvedValue({ filas: [proveedor(true)], total: 1 }),
    buscarPorId: jest.fn(),
    bloquear: jest.fn().mockResolvedValue(null),
  };
  const insumos = { listarDeProveedor: jest.fn() };
  const servicio = new GestionProveedoresService(
    {
      transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
    } as unknown as DataSource,
    proveedores as unknown as ProveedoresService,
    insumos as unknown as InsumosService,
    {
      calificaciones: jest.fn().mockResolvedValue([]),
    } as unknown as RondasCotizacionDatosService,
  );

  it.each([
    [{}, undefined, 1],
    [{ estado: 'Activo' as const, pagina: 2, limite: 5 }, true, 2],
    [{ estado: 'Inactivo' as const }, false, 1],
  ])('busca con %j', async (filtros, activo, pagina) => {
    await expect(servicio.buscar(filtros)).resolves.toMatchObject({
      total: 1,
      pagina,
    });
    expect(proveedores.buscar).toHaveBeenLastCalledWith(
      expect.objectContaining({ activo }),
    );
  });

  it.each([
    [true, [], { modificar: null, darDeBaja: null }],
    [
      true,
      [{ id: 'i', nombre: 'Harina', activo: true, proveedores: [] }],
      { darDeBaja: expect.stringContaining('único proveedor') },
    ],
    [false, [], { reactivar: null }],
  ])(
    'la ficha dice qué se puede hacer (activo %s)',
    async (activo, suyos, restricciones) => {
      proveedores.buscarPorId.mockResolvedValue(proveedor(activo));
      insumos.listarDeProveedor.mockResolvedValue(suyos);

      const ficha = await servicio.ficha('p');

      expect(ficha.restricciones).toMatchObject(restricciones);
    },
  );

  it.each(['ficha', 'darDeBaja', 'reactivar'] as const)(
    '%s avisa si no existe',
    async (metodo) => {
      proveedores.buscarPorId.mockResolvedValue(null);

      await expect(servicio[metodo]('x')).rejects.toMatchObject({
        mensaje: 'No encontramos al proveedor.',
      });
    },
  );

  it('el controlador delega y los datos se validan', async () => {
    const dobles = {
      registrar: jest.fn(),
      buscar: jest.fn(),
      ficha: jest.fn(),
      modificar: jest.fn(),
      darDeBaja: jest.fn(),
      reactivar: jest.fn(),
    };
    const controlador = new ProveedoresController(
      dobles as unknown as GestionProveedoresService,
    );
    const nada = {} as never;

    await controlador.registrar(nada);
    await controlador.buscar(nada);
    await controlador.ficha('p');
    await controlador.modificar('p', nada);
    await controlador.darDeBaja('p', { confirmar: true });
    await controlador.reactivar('p');

    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalledTimes(1);
    }
    for (const [clase, datos, campo] of [
      [BuscarProveedoresDto, { pagina: '0', limite: '1' }, 'pagina'],
      [DarDeBajaProveedorDto, {}, 'confirmar'],
      [RegistrarProveedorDto, { email: 'x' }, 'email'],
      [ModificarProveedorDto, {}, 'nombre'],
    ] as const) {
      const errores = await validate(
        plainToInstance(clase as new () => object, datos),
      );
      expect(errores.map((e) => e.property)).toContain(campo);
    }
  });
});

describe('promediarCalificaciones', () => {
  it('sin encargos calificados no hay promedio', () => {
    expect(promediarCalificaciones([])).toBeNull();
  });

  it('promedia cada criterio y el general con dos decimales', () => {
    expect(
      promediarCalificaciones([
        { despacho: 5, precio: 4, calidad: 3 },
        { despacho: 4, precio: 4, calidad: 3 },
        { despacho: 4, precio: 3, calidad: 3 },
      ]),
    ).toEqual({
      despacho: 4.33,
      precio: 3.67,
      calidad: 3,
      general: 3.67,
      cantidad: 3,
    });
  });
});
