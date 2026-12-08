import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DataSource, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../../test/dobles/consulta';
import type { CorreoService } from '../../../../integraciones/correo/correo.service';
import type { ClientesService } from '../../../clientes/clientes.service';
import type { PedidosService } from '../../../pedidos-produccion/pedidos/pedidos.service';
import type { AvisosDeCompraCliente } from '../../../clientes/avisos-compra-cliente';
import type { VentasService } from '../../../punto-venta/ventas/ventas.service';
import { CampanaReactivacionController } from './campana-reactivacion.controller';
import { CampanaReactivacionService } from './campana-reactivacion.service';
import { categoriasFavoritas, proximaEjecucion } from './campana.calculos';
import {
  GuardarCampanaDto,
  UsarRecomendadoDto,
  VistaPreviaCampanaDto,
} from './dto/guardar-campana.dto';
import { CampanaReactivacion } from './entities/campana-reactivacion.entity';
import type { ClienteCampana } from './entities/cliente-campana.entity';
import type { EjecucionCampana } from './entities/ejecucion-campana.entity';
import type { ReglaCupon } from './entities/regla-cupon.entity';

// Lunes 23/11/2026, 10:00 en Argentina.
const AHORA = new Date('2026-11-23T13:00:00Z');

const campana = (datos: object = {}) => ({
  id: 'c1',
  umbralInactividadDias: 60,
  diasSeguimiento: 30,
  diaEjecucion: 1,
  horaEjecucion: '09:00:00',
  plantillaCorreo: 'Hola {nombre_cliente}, te gustan {productos_favoritos}',
  plantillaCorreoSinCompras: 'Bienvenida {nombre_cliente}',
  comprasClienteFrecuente: 3,
  diasRecordatorioCupon: 5,
  activa: true,
  ...datos,
});
const regla = (segmento: string, principal = 10, prueba = 15) => ({
  id: `r-${segmento}`,
  segmento,
  porcentajePrincipal: principal,
  porcentajePrueba: prueba,
});
const cliente = (id: string, ultima: string | null) => ({
  id,
  fechaRegistro: '2026-01-01',
  fechaUltimaCompra: ultima,
  persona: { nombre: id, apellido: 'Test', email: `${id}@x.test` },
});

const repo = () => ({
  find: jest.fn().mockResolvedValue([]),
  findOne: jest.fn().mockResolvedValue(null),
  count: jest.fn(),
  exists: jest.fn().mockResolvedValue(false),
  create: jest.fn((d: object) => d),
  save: jest.fn((d: object) => Promise.resolve({ id: 'nuevo', ...d })),
  update: jest.fn(),
  insert: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('CampanaReactivacionService', () => {
  let campanas: ReturnType<typeof repo>;
  let ejecuciones: ReturnType<typeof repo>;
  let contactos: ReturnType<typeof repo>;
  let reglas: ReturnType<typeof repo>;
  let enTransaccion: ReturnType<typeof repo>;
  let consulta: ReturnType<typeof consultaSimulada>;
  let clientes: { activosConCorreo: jest.Mock };
  let ventas: Record<string, jest.Mock>;
  let pedidos: Record<string, jest.Mock>;
  let correo: { enviar: jest.Mock };
  let avisos: { suscribir: jest.Mock };
  let servicio: CampanaReactivacionService;

  const resultados = (valores: Record<string, unknown>) => {
    consulta = consultaSimulada(valores);
    contactos.createQueryBuilder.mockReturnValue(consulta.builder);
  };

  beforeEach(() => {
    jest.useFakeTimers({ now: AHORA });
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    campanas = repo();
    ejecuciones = repo();
    contactos = repo();
    reglas = repo();
    enTransaccion = repo();
    campanas.findOne.mockResolvedValue(campana());
    reglas.find.mockResolvedValue([
      regla('SinCompras'),
      regla('Ocasional'),
      regla('Frecuente'),
    ]);
    resultados({ getRawMany: [] });
    clientes = {
      activosConCorreo: jest
        .fn()
        .mockResolvedValue([
          cliente('nueva', null),
          cliente('ocasional', '2026-05-01'),
          cliente('frecuente', '2026-05-01'),
        ]),
    };
    ventas = {
      unidadesPorCategoriaDeClientes: jest.fn().mockResolvedValue([
        {
          clienteId: 'ocasional',
          categoriaId: 't',
          categoria: 'Tortas',
          unidades: 2,
        },
      ]),
      unidadesPorProductoDeClientes: jest
        .fn()
        .mockResolvedValue([
          {
            clienteId: 'ocasional',
            productoId: 'p1',
            producto: 'Torta Oreo',
            unidades: 2,
          },
        ]),
      comprasPorCliente: jest.fn().mockResolvedValue(
        new Map([
          ['frecuente', 2],
          ['ocasional', 1],
        ]),
      ),
    };
    pedidos = {
      unidadesPorCategoriaDeClientes: jest.fn().mockResolvedValue([]),
      comprasPorCliente: jest
        .fn()
        .mockResolvedValue(new Map([['frecuente', 1]])),
    };
    correo = { enviar: jest.fn() };
    avisos = { suscribir: jest.fn() };
    servicio = new CampanaReactivacionService(
      campanas as unknown as Repository<CampanaReactivacion>,
      ejecuciones as unknown as Repository<EjecucionCampana>,
      contactos as unknown as Repository<ClienteCampana>,
      reglas as unknown as Repository<ReglaCupon>,
      {
        transaction: (trabajo: (m: unknown) => unknown) =>
          trabajo({ getRepository: () => enTransaccion }),
      } as unknown as DataSource,
      clientes as unknown as ClientesService,
      ventas as unknown as VentasService,
      pedidos as unknown as PedidosService,
      correo as unknown as CorreoService,
      avisos as unknown as AvisosDeCompraCliente,
      {
        get: () => ({ urlFrontend: 'https://tienda.test' }),
      } as unknown as ConfigService<never, true>,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('configuración', () => {
    it('muestra la campaña con sus reglas y las últimas ejecuciones', async () => {
      ejecuciones.findOne.mockResolvedValue({
        fechaEjecucion: new Date('2026-11-16T12:05:00Z'),
      });
      ejecuciones.find.mockResolvedValue([
        { id: 'e1', fechaEjecucion: AHORA, umbralAplicadoDias: 60 },
        { id: 'e2', fechaEjecucion: AHORA, umbralAplicadoDias: 60 },
      ]);
      resultados({
        getRawMany: [{ ejecucionId: 'e1', contactados: '3', reactivados: '1' }],
      });
      reglas.find.mockResolvedValue([regla('Ocasional')]);

      const vista = await servicio.obtener();

      expect(vista.horaEjecucion).toBe('09:00');
      expect(vista.reglas.map((r) => r.segmento)).toEqual(['Ocasional']);
      expect(vista.proximaEjecucion).not.toBeNull();
      expect(
        vista.ultimasEjecuciones.map((e) => [e.contactados, e.reactivados]),
      ).toEqual([
        [3, 1],
        [0, 0],
      ]);
    });

    it('desactivada no tiene próxima ejecución', async () => {
      campanas.findOne.mockResolvedValue(campana({ activa: false }));

      await expect(servicio.obtener()).resolves.toMatchObject({
        proximaEjecucion: null,
        ultimasEjecuciones: [],
      });
    });

    it('avisa si la campaña no está creada', async () => {
      campanas.findOne.mockResolvedValue(null);

      await expect(servicio.obtener()).rejects.toMatchObject({
        mensaje: expect.stringContaining('no está creada'),
      });
    });

    const datos = (cambios: object = {}) => ({
      ...campana(),
      horaEjecucion: '09:00',
      reglas: [
        regla('SinCompras'),
        regla('Ocasional', 12, 15),
        regla('Frecuente'),
      ] as never,
      ...cambios,
    });

    it('guarda la campaña y solo las reglas que cambiaron', async () => {
      enTransaccion.findOne
        .mockResolvedValueOnce(regla('SinCompras'))
        .mockResolvedValueOnce(regla('Ocasional'))
        .mockResolvedValueOnce(null);

      const guardada = await servicio.guardar(datos());

      expect(guardada.mensaje).toContain('Próxima ejecución');
      expect(enTransaccion.update).toHaveBeenCalledTimes(2);
      expect(enTransaccion.insert).toHaveBeenCalledTimes(1);
    });

    it('también cuando solo cambia el porcentaje de prueba', async () => {
      campanas.findOne.mockResolvedValue(campana({ activa: false }));
      enTransaccion.findOne.mockResolvedValue(regla('Ocasional', 10, 20));

      const guardada = await servicio.guardar(
        datos({ activa: false, reglas: datos().reglas }),
      );

      expect(guardada.mensaje).toContain('desactivada');
    });

    it.each([
      [{ plantillaCorreo: '  ' }, 'plantillaCorreo'],
      [
        { plantillaCorreoSinCompras: '{categoria_favorita}' },
        'plantillaCorreoSinCompras',
      ],
      [{ diasRecordatorioCupon: 30 }, 'diasRecordatorioCupon'],
      [{ reglas: [regla('Ocasional')] }, 'reglas'],
    ])('no guarda %j', async (cambios, campo) => {
      await expect(servicio.guardar(datos(cambios))).rejects.toMatchObject({
        errores: { [campo]: [expect.any(String)] },
      });
    });
  });

  describe('porcentaje recomendado', () => {
    it('pasa el de prueba a principal', async () => {
      await servicio.usarPorcentajeRecomendado('Ocasional', 15);

      expect(reglas.update).toHaveBeenCalledWith('r-Ocasional', {
        porcentajePrincipal: 15,
        porcentajePrueba: 10,
      });
    });

    it('si ya es el principal no cambia nada', async () => {
      await servicio.usarPorcentajeRecomendado('Ocasional', 10);

      expect(reglas.update).not.toHaveBeenCalled();
    });

    it('rechaza uno que no se está probando o un grupo sin regla', async () => {
      await expect(
        servicio.usarPorcentajeRecomendado('Ocasional', 40),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('ya no es uno'),
      });
      reglas.find.mockResolvedValue([]);
      await expect(
        servicio.usarPorcentajeRecomendado('Ocasional', 10),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('No se encontró'),
      });
    });
  });

  it.each(['Inactivo', 'SinCompras'] as const)(
    'muestra la vista previa del correo %s',
    (tipo) => {
      const vista = servicio.vistaPrevia({
        tipo,
        plantilla: 'Hola {nombre_cliente}, {categoria_cupon}',
      });

      expect(vista.html).toContain('Hola María');
    },
  );

  it('cuenta a quiénes se les escribiría', async () => {
    resultados({
      getRawMany: [{ clienteId: 'otro', ultimo: '2026-11-01T00:00:00Z' }],
    });

    await expect(servicio.destinatarios()).resolves.toEqual({
      sinCompras: 1,
      ocasionales: 1,
      frecuentes: 1,
      inactivos: 2,
      total: 3,
    });
  });

  describe('ejecución', () => {
    it('le escribe a cada cliente con su cupón', async () => {
      resultados({
        getRawMany: [
          { segmento: 'Ocasional', porcentaje: '10', cantidad: '1' },
          { segmento: 'Ocasional', porcentaje: '15', cantidad: '0' },
        ],
      });
      // La consulta de últimos contactos usa el mismo doble: se separa en dos.
      contactos.createQueryBuilder
        .mockReturnValueOnce(consultaSimulada({ getRawMany: [] }).builder)
        .mockReturnValue(consulta.builder);

      const resultado = await servicio.ejecutarAhora();

      expect(resultado).toMatchObject({
        contactados: 3,
        sinCompras: 1,
        ocasionales: 1,
        frecuentes: 1,
        fallidos: [],
        mensaje: expect.stringContaining('3 clientes'),
      });
      // Al cliente que compró se le nombra lo que más compró.
      expect(
        correo.enviar.mock.calls.map(([c]) => (c as { texto: string }).texto),
      ).toEqual(
        expect.arrayContaining([expect.stringContaining('Torta Oreo')]),
      );
      const porcentajes = contactos.save.mock.calls.map(
        ([c]) => c as unknown as { segmento: string; porcentajeCupon: number },
      );
      expect(porcentajes.find((c) => c.segmento === 'Ocasional')).toMatchObject(
        { porcentajeCupon: 15, categoriaCupon: { id: 't' } },
      );
    });

    it('informa los correos que no salieron', async () => {
      correo.enviar
        .mockResolvedValueOnce(undefined)
        .mockRejectedValue(new Error('caída'));

      const resultado = await servicio.ejecutarAhora();

      expect(resultado.mensaje).toContain('1 cliente,');
      expect(resultado.mensaje).toContain('No se pudo enviar el correo a:');
    });

    it('saltea los grupos sin regla y avisa si no hubo a quién', async () => {
      reglas.find.mockResolvedValue([]);
      clientes.activosConCorreo.mockResolvedValue([]);

      await expect(servicio.ejecutarAhora()).resolves.toMatchObject({
        contactados: 0,
        mensaje: expect.stringContaining('ningún cliente'),
      });

      clientes.activosConCorreo.mockResolvedValue([cliente('nueva', null)]);
      await servicio.ejecutarAhora();
      expect(contactos.save).not.toHaveBeenCalled();
    });

    it('falla si no puede generar un código sin repetir', async () => {
      contactos.exists.mockResolvedValue(true);

      await expect(servicio.ejecutarAhora()).rejects.toMatchObject({
        mensaje: expect.stringContaining('código del cupón'),
      });
      expect(contactos.exists).toHaveBeenCalledTimes(5);
    });

    it('no corre dos veces a la vez', async () => {
      let liberar: (valor: never[]) => void = () => undefined;
      clientes.activosConCorreo.mockReturnValue(
        new Promise((resolver) => (liberar = resolver)),
      );

      const primera = servicio.ejecutarAhora();
      await jest.advanceTimersByTimeAsync(0);

      await expect(servicio.ejecutarAhora()).rejects.toMatchObject({
        mensaje: expect.stringContaining('ya se está ejecutando'),
      });
      await expect(servicio.ejecutarSiCorresponde(AHORA)).resolves.toBeNull();
      liberar([]);
      await primera;
    });

    it('no se ejecuta a mano si está desactivada', async () => {
      campanas.findOne.mockResolvedValue(campana({ activa: false }));

      await expect(servicio.ejecutarAhora()).rejects.toMatchObject({
        mensaje: expect.stringContaining('desactivada'),
      });
      await expect(servicio.ejecutarSiCorresponde()).resolves.toBeNull();
    });

    it('la programada corre solo cuando le toca', async () => {
      clientes.activosConCorreo.mockResolvedValue([]);

      await expect(servicio.ejecutarSiCorresponde()).resolves.not.toBeNull();
      campanas.findOne.mockResolvedValue(campana({ diaEjecucion: 5 }));
      await expect(servicio.ejecutarSiCorresponde()).resolves.toBeNull();
    });
  });

  it.each([
    [{ affected: 4 }, 4],
    [{}, 0],
  ])('cierra los seguimientos vencidos %j', async (respuesta, cuantos) => {
    resultados({ execute: respuesta });

    await expect(servicio.cerrarSeguimientosVencidos()).resolves.toBe(cuantos);
  });

  it('recuerda el cupón solo a quien tiene correo y recibe el envío', async () => {
    const pendiente = (
      id: string,
      email: string | null,
      categoria?: string,
    ) => ({
      id,
      codigoCupon: 'ABCD1234',
      porcentajeCupon: 10,
      fechaVencimientoCodigo: AHORA,
      categoriaCupon: categoria ? { nombre: categoria } : null,
      cliente: { persona: { nombre: id, email } },
    });
    contactos.find.mockResolvedValue([
      pendiente('a', 'a@x.test', 'Tortas'),
      pendiente('b', null),
      pendiente('c', 'c@x.test'),
    ]);
    correo.enviar
      .mockResolvedValueOnce(undefined)
      .mockRejectedValue(new Error('caída'));

    await expect(servicio.enviarRecordatorios()).resolves.toBe(1);
    expect(contactos.update).toHaveBeenCalledTimes(1);
  });

  it('entrega los datos para el reporte', async () => {
    ejecuciones.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(servicio.hayEjecuciones()).resolves.toBe(true);
    await expect(servicio.hayEjecuciones()).resolves.toBe(false);
    await servicio.ejecucionesEntre(AHORA, AHORA);
    await expect(servicio.contactosDe([])).resolves.toEqual([]);
    await servicio.contactosDe(['e1']);
    await expect(servicio.diasDeSeguimiento()).resolves.toBe(30);
    expect((await servicio.reglasVigentes()).size).toBe(3);
    expect(contactos.find).toHaveBeenCalledTimes(1);
  });

  it('marca como reactivado al cliente que compra', async () => {
    servicio.onModuleInit();
    const escuchar = avisos.suscribir.mock.calls[0][0] as (
      id: string,
      manager: unknown,
    ) => Promise<void>;
    const actualizacion = consultaSimulada({ execute: {} });
    const repositorio = {
      findOne: jest.fn().mockResolvedValue(campana()),
      createQueryBuilder: () => actualizacion.builder,
    };
    const manager = { getRepository: () => repositorio };

    await escuchar('cli', manager);
    repositorio.findOne.mockResolvedValue(null);
    await escuchar('cli', manager);

    expect(
      actualizacion.llamadas.filter(([metodo]) => metodo === 'execute'),
    ).toHaveLength(1);
  });

  it('elige la categoría favorita desempatando por nombre', () => {
    const fila = (categoriaId: string, categoria: string) => ({
      clienteId: 'a',
      categoriaId,
      categoria,
      unidades: 1,
    });

    expect(
      categoriasFavoritas([fila('t', 'Tortas'), fila('b', 'Budines')]).get('a'),
    ).toMatchObject({ nombre: 'Budines' });
  });

  it.each([
    ['ya le toca', '2026-11-23', 1, '09:00', null, AHORA.toISOString()],
    [
      'hoy más tarde',
      '2026-11-23',
      1,
      '18:00',
      null,
      '2026-11-23T21:00:00.000Z',
    ],
    [
      'hoy ya corrió',
      '2026-11-23',
      1,
      '09:00',
      AHORA,
      '2026-11-30T12:00:00.000Z',
    ],
    ['otro día', '2026-11-23', 3, '09:00', null, '2026-11-25T12:00:00.000Z'],
    [
      'fecha atrasada',
      '2026-01-05',
      1,
      '09:00',
      AHORA,
      '2026-01-12T12:00:00.000Z',
    ],
  ])('próxima ejecución: %s', (_caso, hoy, dia, hora, ultima, esperada) => {
    expect(proximaEjecucion(AHORA, hoy, dia, hora, ultima).toISOString()).toBe(
      esperada,
    );
  });

  it('el controlador delega y los datos se validan', async () => {
    const dobles = {
      obtener: jest.fn(),
      guardar: jest.fn(),
      vistaPrevia: jest.fn(),
      destinatarios: jest.fn(),
      ejecutarAhora: jest.fn(),
      usarPorcentajeRecomendado: jest.fn(),
    };
    const controlador = new CampanaReactivacionController(
      dobles as unknown as CampanaReactivacionService,
    );
    const nada = {} as never;

    await controlador.obtener();
    await controlador.guardar(nada);
    controlador.vistaPrevia(nada);
    await controlador.destinatarios();
    await controlador.ejecutar();
    await controlador.usarRecomendado({
      segmento: 'Ocasional',
      porcentaje: 15,
    });

    expect(dobles.usarPorcentajeRecomendado).toHaveBeenCalledWith(
      'Ocasional',
      15,
    );
    expect(dobles.obtener).toHaveBeenCalledTimes(2);
    for (const [clase, datos, campo] of [
      [GuardarCampanaDto, { reglas: [{ segmento: 'x' }] }, 'reglas'],
      [UsarRecomendadoDto, { segmento: 'x' }, 'segmento'],
      [VistaPreviaCampanaDto, { tipo: 'x' }, 'tipo'],
    ] as const) {
      const errores = await validate(
        plainToInstance(clase as new () => object, datos),
      );
      expect(errores.map((e) => e.property)).toContain(campo);
    }
  });
});
