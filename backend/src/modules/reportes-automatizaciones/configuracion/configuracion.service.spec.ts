import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Repository } from 'typeorm';
import type { RecetasService } from '../../inventario-catalogo/recetas/recetas.service';
import { ConfiguracionController } from './configuracion.controller';
import { ConfiguracionService } from './configuracion.service';
import { CambiarCotizacionAutomaticaDto } from './dto/cambiar-cotizacion-automatica.dto';
import {
  CrearOpcionTortaDto,
  ModificarOpcionTortaDto,
} from './dto/opcion-torta.dto';
import type { ConfiguracionSistema } from './entities/configuracion-sistema.entity';
import type { HorarioAtencion } from './entities/horario-atencion.entity';
import {
  TipoOpcionTorta,
  type OpcionTorta,
} from './entities/opcion-torta.entity';
import type { PeriodoNoLaborable } from './entities/periodo-no-laborable.entity';
import { OpcionesTortaController } from './opciones-torta.controller';
import { OpcionesTortaService } from './opciones-torta.service';
import { aVistaDeParametros } from './parametros.definicion';

const config = () =>
  ({
    anticipacionMinimaTortaDias: 4,
    anticipacionMinimaMesaDulceDias: 15,
    anticipacionMinimaTortaMesaDulceDias: 20,
    anticipacionMaximaDias: 30,
    cotizacionAutomaticaActiva: true,
    encargoAutomaticoActivo: false,
  }) as ConfiguracionSistema;

describe('ConfiguracionService', () => {
  let configuracion: Record<string, jest.Mock>;
  let horarios: { find: jest.Mock };
  let periodos: Record<string, jest.Mock> & { manager?: object };
  let interno: Record<string, jest.Mock>;
  let manager: Record<string, jest.Mock>;
  let servicio: ConfiguracionService;

  beforeEach(() => {
    configuracion = {
      findOneByOrFail: jest.fn().mockResolvedValue(config()),
      update: jest.fn(),
    };
    horarios = { find: jest.fn() };
    interno = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve(d)),
    };
    manager = { query: jest.fn(), getRepository: jest.fn(() => interno) };
    periodos = {
      find: jest.fn(),
      findOneBy: jest.fn(),
      delete: jest.fn(),
    };
    periodos.manager = {
      transaction: (trabajo: (m: unknown) => unknown) => trabajo(manager),
    };
    servicio = new ConfiguracionService(
      configuracion as unknown as Repository<ConfiguracionSistema>,
      horarios as unknown as Repository<HorarioAtencion>,
      periodos as unknown as Repository<PeriodoNoLaborable>,
    );
  });

  it('exige al menos un parámetro', async () => {
    await expect(
      servicio.actualizar({ anticipacionMaximaDias: undefined }),
    ).rejects.toMatchObject({
      mensaje: 'Indicá al menos un parámetro para cambiar.',
    });
  });

  it('guarda los cambios válidos', async () => {
    await servicio.actualizar({ anticipacionMaximaDias: 40 });

    expect(configuracion.update).toHaveBeenCalledWith(1, {
      anticipacionMaximaDias: 40,
    });
  });

  it.each([
    [{ anticipacionMinimaTortaDias: 31 }, 'anticipacionMinimaTortaDias'],
    [{ anticipacionMaximaDias: 3 }, 'anticipacionMaximaDias'],
  ])('rechaza %j junto al campo cambiado', async (cambios, campo) => {
    const error = await servicio.actualizar(cambios).catch((e: unknown) => e);

    expect(error).toMatchObject({ errores: { [campo]: [expect.any(String)] } });
    expect(configuracion.update).not.toHaveBeenCalled();
  });

  it('señala la mínima si el problema ya estaba y se cambia otra cosa', async () => {
    configuracion.findOneByOrFail.mockResolvedValue({
      ...config(),
      anticipacionMaximaDias: 3,
    });

    const error = await servicio
      .actualizar({ minutosEsperaPago: 10 })
      .catch((e: unknown) => e);

    expect(error).toMatchObject({
      errores: { anticipacionMinimaTortaDias: [expect.any(String)] },
    });
  });

  it('informa y cambia la cotización automática', async () => {
    await expect(servicio.estadoCotizacionAutomatica()).resolves.toEqual({
      activa: true,
      encargoAutomatico: false,
    });
    await servicio.cambiarCotizacionAutomatica({});
    expect(configuracion.update).not.toHaveBeenCalled();

    await servicio.cambiarCotizacionAutomatica({
      activa: false,
      encargoAutomatico: true,
    });
    expect(configuracion.update).toHaveBeenCalledWith(1, {
      cotizacionAutomaticaActiva: false,
      encargoAutomaticoActivo: true,
    });
  });

  it('lee horarios y períodos y los elimina', async () => {
    await servicio.horariosDeAtencion();
    await servicio.listarPeriodosNoLaborables();
    await servicio.buscarPeriodoNoLaborable('p');
    await servicio.periodosNoLaborablesDesde('2026-11-20');
    await servicio.eliminarPeriodoNoLaborable('p');

    expect(horarios.find).toHaveBeenCalled();
    expect(periodos.find).toHaveBeenCalledTimes(2);
    expect(periodos.delete).toHaveBeenCalledWith({ id: 'p' });
  });

  it('registra un período solo si no se superpone', async () => {
    const datos = {
      fechaDesde: '2026-12-01',
      fechaHasta: '2026-12-02',
      motivo: 'x',
    };

    await expect(servicio.registrarPeriodoNoLaborable(datos)).resolves.toEqual({
      periodo: datos,
    });
    interno.findOne.mockResolvedValue({ id: 'otro' });
    await expect(servicio.registrarPeriodoNoLaborable(datos)).resolves.toEqual({
      superpuesto: { id: 'otro' },
    });
    expect(interno.save).toHaveBeenCalledTimes(1);
  });

  it('el controlador muestra los parámetros y delega', async () => {
    const dobles = {
      obtener: jest.fn().mockResolvedValue(config()),
      actualizar: jest.fn().mockResolvedValue(config()),
      estadoCotizacionAutomatica: jest.fn(),
      cambiarCotizacionAutomatica: jest.fn(),
    };
    const controlador = new ConfiguracionController(
      dobles as unknown as ConfiguracionService,
    );

    await expect(controlador.ver()).resolves.not.toHaveLength(0);
    await controlador.actualizar({});
    await controlador.verCotizacionAutomatica();
    await controlador.cambiarCotizacionAutomatica({});
    const errores = await validate(
      plainToInstance(CambiarCotizacionAutomaticaDto, { activa: 'sí' }),
    );

    expect(dobles.cambiarCotizacionAutomatica).toHaveBeenCalledWith({});
    expect(errores.map((e) => e.property)).toEqual(['activa']);
  });

  it('avisa qué tipos no se pueden pedir con la máxima elegida', () => {
    const nota = aVistaDeParametros({
      ...config(),
      anticipacionMaximaDias: 10,
    }).find((p) => p.clave === 'anticipacionMaximaDias')!.nota;

    expect(nota).toContain('mesa dulce, no se puede pedir');
    expect(nota).toContain('torta, 6 días');
  });
});

describe('OpcionesTortaService: administrar', () => {
  const opcion = (id: string, nombre: string, activo = true) =>
    ({ id, nombre, activo, tipo: TipoOpcionTorta.Sabor }) as OpcionTorta;
  let repo: Record<string, jest.Mock>;
  let servicio: OpcionesTortaService;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([opcion('1', 'Coco')]),
      findOneBy: jest.fn().mockResolvedValue(opcion('1', 'Coco')),
      findBy: jest
        .fn()
        .mockResolvedValue([
          opcion('1', 'Coco'),
          opcion('2', 'Vainilla', false),
        ]),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve({ id: '9', ...d })),
    };
    servicio = new OpcionesTortaService(
      repo as unknown as Repository<OpcionTorta>,
      {} as RecetasService,
    );
  });

  it('lista y busca', async () => {
    await expect(servicio.listar()).resolves.toHaveLength(1);
    await expect(servicio.buscar('1')).resolves.toMatchObject({
      nombre: 'Coco',
    });
    repo.findOneBy.mockResolvedValue(null);
    await expect(servicio.buscar('x')).resolves.toBeNull();
  });

  it('crea una opción activa', async () => {
    await expect(
      servicio.crear({ tipo: TipoOpcionTorta.Sabor, nombre: 'Limón' }),
    ).resolves.toMatchObject({ nombre: 'Limón', activo: true });
  });

  it.each([
    ['otro', '"Otro" ya se ofrece'],
    ['COCO', 'Ya existe "Coco".'],
    ['vainilla', 'desactivada'],
  ])('no crea "%s"', async (nombre, mensaje) => {
    await expect(
      servicio.crear({ tipo: TipoOpcionTorta.Sabor, nombre }),
    ).rejects.toMatchObject({
      campo: 'nombre',
      mensaje: expect.stringContaining(mensaje),
    });
  });

  it.each([
    [{ nombre: 'Limón' }, { nombre: 'Limón', activo: true }],
    [{ nombre: 'Coco' }, { nombre: 'Coco', activo: true }],
    [{ activo: false }, { nombre: 'Coco', activo: false }],
  ])('modifica con %j', async (datos, esperado) => {
    await expect(servicio.modificar('1', datos)).resolves.toMatchObject(
      esperado,
    );
  });

  it('avisa si no existe', async () => {
    repo.findOneBy.mockResolvedValue(null);

    await expect(servicio.modificar('x', {})).rejects.toMatchObject({
      mensaje: 'No encontramos esa opción.',
    });
  });

  it('sin pisos no consulta las opciones', async () => {
    await expect(servicio.normalizarPisos([])).resolves.toEqual([]);
    expect(repo.find).not.toHaveBeenCalled();
  });

  it('el controlador delega y los datos se validan', async () => {
    const dobles = {
      listar: jest.fn(),
      crear: jest.fn(),
      modificar: jest.fn(),
    };
    const controlador = new OpcionesTortaController(
      dobles as unknown as OpcionesTortaService,
    );
    const nada = {} as never;

    await controlador.listar();
    await controlador.crear(nada);
    await controlador.modificar('1', nada);

    expect(dobles.modificar).toHaveBeenCalledWith('1', nada);
    for (const [clase, datos, campo] of [
      [CrearOpcionTortaDto, { tipo: 'x', nombre: ' a ' }, 'tipo'],
      [ModificarOpcionTortaDto, { activo: 'x' }, 'activo'],
    ] as const) {
      const errores = await validate(
        plainToInstance(clase as new () => object, datos),
      );
      expect(errores.map((e) => e.property)).toContain(campo);
    }
  });
});
