import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { DataSource } from 'typeorm';
import type { CorreoService } from '../../../../integraciones/correo/correo.service';
import type { RondasCotizacionDatosService } from '../../../inventario-catalogo/proveedores/rondas-cotizacion-datos.service';
import type { UsuariosService } from '../../../seguridad-acceso/empleados/usuarios.service';
import type { ConfiguracionService } from '../../configuracion/configuracion.service';
import { CotizacionProveedorController } from './cotizacion-proveedor.controller';
import type { CotizacionesAutomaticasService } from './cotizaciones-automaticas.service';
import { CalificarEncargoDto } from './dto/calificar-encargo.dto';
import { ListarRondasDto } from './dto/listar-rondas.dto';
import { ResponderCotizacionDto } from './dto/responder-cotizacion.dto';
import { RondasCotizacionController } from './rondas-cotizacion.controller';
import { RondasCotizacionService } from './rondas-cotizacion.service';

const TOKEN = 'a'.repeat(43);
const futuro = new Date('2999-01-01T12:00:00Z');
const pasado = new Date('2000-01-01T12:00:00Z');

const detalle = (id: string, insumo: string, datos: object = {}) => ({
  id,
  insumo: { id: insumo, nombre: insumo, unidadMedida: { sigla: 'kg' } },
  cantidadSolicitada: 10,
  precioUnitarioCotizado: null as number | null,
  cantidadOfrecida: null as number | null,
  cantidadEncargada: null as number | null,
  ...datos,
});
const solicitud = (id: string, proveedor: string, datos: object = {}) => ({
  id,
  numeroSdc: 1,
  proveedor: { id: proveedor, nombre: proveedor, contacto: null },
  emailDestino: `${proveedor}@x.test`,
  estado: 'Enviada',
  fechaVencimiento: futuro,
  fechaRespuesta: null as Date | null,
  fechaEncargo: null as Date | null,
  fechaCalificacion: null as Date | null,
  calificacionDespacho: null as number | null,
  calificacionPrecio: null as number | null,
  calificacionCalidad: null as number | null,
  ronda: { id: 'r1', estado: 'Abierta' },
  detalles: [detalle(`${id}-h`, 'Harina'), detalle(`${id}-a`, 'Azúcar')],
  ...datos,
});
const ronda = (estado: string, solicitudes: object[]) => ({
  id: 'r1',
  numero: 3,
  fechaCreacion: pasado,
  fechaCierre: null,
  estado,
  solicitudes,
});

const respondida = (id: string, proveedor: string, datos: object = {}) =>
  solicitud(id, proveedor, {
    fechaRespuesta: pasado,
    estado: 'Respondida',
    detalles: [
      detalle(`${id}-h`, 'Harina', {
        precioUnitarioCotizado: 100,
        cantidadOfrecida: 4,
        cantidadEncargada: 4,
      }),
      detalle(`${id}-a`, 'Azúcar'),
    ],
    ...datos,
  });

describe('RondasCotizacionService', () => {
  let datos: Record<string, jest.Mock>;
  let cotizaciones: { reenviarEnlace: jest.Mock };
  let configuracion: { obtener: jest.Mock };
  let correo: { enviar: jest.Mock };
  let usuarios: { listarAdministradoresActivos: jest.Mock };
  let servicio: RondasCotizacionService;

  beforeEach(() => {
    datos = {
      buscarPorToken: jest.fn(),
      buscarCompleta: jest.fn(),
      buscarSolicitud: jest.fn(),
      bloquear: jest.fn(),
      guardarRespuesta: jest.fn(),
      listar: jest.fn(),
      calificaciones: jest.fn().mockResolvedValue([]),
      calificar: jest.fn(),
      abiertasVencidas: jest.fn(),
      marcarVencidasSinRespuesta: jest.fn(),
      guardarAdjudicacion: jest.fn(),
      cambiarEstadoRonda: jest.fn(),
      marcarEncargo: jest.fn(),
    };
    cotizaciones = { reenviarEnlace: jest.fn().mockResolvedValue(true) };
    configuracion = {
      obtener: jest.fn().mockResolvedValue({
        encargoAutomaticoActivo: true,
        horasValidezCotizacion: 48,
      }),
    };
    correo = { enviar: jest.fn() };
    usuarios = {
      listarAdministradoresActivos: jest
        .fn()
        .mockResolvedValue([{ email: 'v@x.test', nombre: 'Vanesa' }]),
    };
    servicio = new RondasCotizacionService(
      {
        get: () => ({ urlFrontend: 'https://tienda.test' }),
      } as unknown as ConfigService<never, true>,
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      datos as unknown as RondasCotizacionDatosService,
      cotizaciones as unknown as CotizacionesAutomaticasService,
      configuracion as unknown as ConfiguracionService,
      correo as unknown as CorreoService,
      usuarios as unknown as UsuariosService,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  describe('el proveedor con su enlace', () => {
    it.each([
      ['corto', null],
      [TOKEN, null],
      [TOKEN, solicitud('s', 'Molino', { ronda: null })],
      [TOKEN, solicitud('s', 'Molino', { fechaVencimiento: null })],
    ])('rechaza el enlace (%#)', async (token, encontrada) => {
      datos.buscarPorToken.mockResolvedValue(encontrada);

      await expect(servicio.verComoProveedor(token)).rejects.toMatchObject({
        mensaje: expect.stringContaining('no es válido'),
      });
    });

    it.each([
      [{}, null],
      [{ fechaVencimiento: pasado }, 'El plazo para cotizar venció'],
      [{ ronda: { estado: 'Cerrada' } }, 'no se pueden cargar precios'],
      [
        { ronda: { estado: 'Cerrada' }, fechaRespuesta: pasado },
        'Gracias por responder',
      ],
    ])('dice si sigue abierta (%j)', async (cambios, motivo) => {
      datos.buscarPorToken.mockResolvedValue(solicitud('s', 'Molino', cambios));

      const vista = await servicio.verComoProveedor(TOKEN);

      expect(vista.abierta).toBe(motivo === null);
      if (motivo) expect(vista.motivoCerrada).toContain(motivo);
      expect(vista.items).toHaveLength(2);
    });

    const respuesta = (items: object[]) => ({ items }) as never;
    const completa = respuesta([
      { detalleId: 's-h', precioUnitario: 100, cantidadOfrecida: 5 },
      { detalleId: 's-a', noLoTengo: true },
    ]);

    beforeEach(() => {
      datos.buscarPorToken.mockResolvedValue(solicitud('s', 'Molino'));
    });

    it('guarda la respuesta y cierra cuando respondieron todos', async () => {
      configuracion.obtener.mockResolvedValue({
        encargoAutomaticoActivo: false,
      });
      datos.buscarCompleta.mockResolvedValue(
        ronda('Abierta', [respondida('s', 'Molino')]),
      );

      await servicio.responder(TOKEN, completa);

      expect(datos.guardarRespuesta.mock.calls[0][2]).toEqual([
        { detalleId: 's-h', precioUnitarioCotizado: 100, cantidadOfrecida: 5 },
        { detalleId: 's-a', precioUnitarioCotizado: null, cantidadOfrecida: 0 },
      ]);
      expect(datos.marcarVencidasSinRespuesta).toHaveBeenCalled();
    });

    it('espera si faltan respuestas', async () => {
      datos.buscarCompleta.mockResolvedValue(
        ronda('Abierta', [solicitud('o', 'Otro')]),
      );

      await servicio.responder(TOKEN, completa);

      expect(datos.marcarVencidasSinRespuesta).not.toHaveBeenCalled();
    });

    it('no acepta cambios si ya venció o se cerró', async () => {
      datos.buscarCompleta.mockResolvedValue(ronda('Cerrada', []));
      await expect(servicio.responder(TOKEN, completa)).rejects.toMatchObject({
        mensaje: expect.stringContaining('ya se cerró'),
      });

      datos.buscarPorToken.mockResolvedValue(
        solicitud('s', 'Molino', { fechaVencimiento: pasado }),
      );
      await expect(servicio.responder(TOKEN, completa)).rejects.toMatchObject({
        mensaje: expect.stringContaining('venció'),
      });
      expect(datos.guardarRespuesta).not.toHaveBeenCalled();
    });

    it.each([
      [[{ detalleId: 's-h' }]],
      [[{ detalleId: 's-h' }, { detalleId: 's-h' }]],
      [[{ detalleId: 's-h' }, { detalleId: 'ajeno' }]],
    ])('exige cada insumo una sola vez (%j)', async (items) => {
      await expect(
        servicio.responder(TOKEN, respuesta(items)),
      ).rejects.toMatchObject({ campo: 'items' });
    });

    it('exige precio y cantidad, o marcar que no lo tiene', async () => {
      await expect(
        servicio.responder(
          TOKEN,
          respuesta([{ detalleId: 's-h' }, { detalleId: 's-a' }]),
        ),
      ).rejects.toMatchObject({
        errores: {
          'items.0.precioUnitario': [expect.any(String)],
          'items.1.cantidadOfrecida': [expect.any(String)],
        },
      });
    });
  });

  it('lista las rondas con sus insumos', async () => {
    datos.listar.mockResolvedValue({
      filas: [
        ronda('Abierta', [solicitud('s', 'Molino'), respondida('t', 'Abasto')]),
      ],
      total: 1,
    });

    const pagina = await servicio.listar(1, 10);

    expect(pagina.items[0]).toMatchObject({
      insumos: ['Azúcar', 'Harina'],
      proveedores: 2,
      respondieron: 1,
      estadoEtiqueta: 'Esperando precios',
    });
  });

  describe('detalle', () => {
    const calificada = respondida('t', 'Abasto', {
      fechaEncargo: pasado,
      fechaCalificacion: pasado,
      calificacionDespacho: 5,
      calificacionPrecio: 4,
      calificacionCalidad: 3,
    });

    beforeEach(() => {
      datos.calificaciones.mockResolvedValue([
        { proveedorId: 'Abasto', despacho: 5, precio: 5, calidad: 5 },
      ]);
    });

    it('compara las ofertas, las más baratas primero', async () => {
      datos.buscarCompleta.mockResolvedValue(
        ronda('Cerrada', [
          solicitud('s', 'Zeta'),
          solicitud('v', 'Beta', { estado: 'Vencida' }),
          calificada,
        ]),
      );

      const vista = await servicio.detalle('r1');

      const harina = vista.insumos.find((i) => i.nombre === 'Harina')!;
      expect(harina.ofertas.map((o) => o.proveedor)).toEqual([
        'Abasto',
        'Beta',
        'Zeta',
      ]);
      expect(harina.faltante).toBe(6);
      expect(vista.acciones).toEqual({ cerrar: false, encargar: true });
      expect(vista.solicitudes[2]).toMatchObject({
        totalEncargado: 400,
        calificacion: { despacho: 5, precio: 4, calidad: 3 },
        puedeCalificar: true,
        promedioProveedor: expect.objectContaining({ general: 5 }),
      });
      expect(vista.solicitudes[0]).toMatchObject({
        totalEncargado: null,
        calificacion: null,
        puedeReenviarEnlace: false,
      });
    });

    it('abierta todavía no muestra faltantes y permite reenviar', async () => {
      datos.buscarCompleta.mockResolvedValue(
        ronda('Abierta', [
          solicitud('s', 'Zeta'),
          solicitud('v', 'Beta', { estado: 'Vencida' }),
        ]),
      );

      const vista = await servicio.detalle('r1');

      expect(vista.insumos[0].faltante).toBeNull();
      expect(vista.solicitudes.map((s) => s.puedeReenviarEnlace)).toEqual([
        true,
        false,
      ]);
    });
  });

  it.each(['detalle', 'cerrar', 'encargar'] as const)(
    '%s avisa si no existe',
    async (metodo) => {
      datos.buscarCompleta.mockResolvedValue(null);

      await expect(servicio[metodo]('x')).rejects.toMatchObject({
        mensaje: 'No encontramos esa cotización.',
      });
    },
  );

  it.each([
    ['cerrar', 'Cerrada', 'ya está cerrada'],
    ['encargar', 'Abierta', 'Primero cerrá'],
    ['encargar', 'Encargada', 'ya se encargó'],
  ] as const)('%s no aplica a una %s', async (metodo, estado, mensaje) => {
    datos.buscarCompleta.mockResolvedValue(ronda(estado, []));

    await expect(servicio[metodo]('r1')).rejects.toMatchObject({
      mensaje: expect.stringContaining(mensaje),
    });
  });

  describe('cierre y encargo', () => {
    // La misma ronda cambia de estado a medida que se la lee.
    const alLeer = (...estados: (object | null)[]) => {
      for (const estado of estados) {
        datos.buscarCompleta.mockResolvedValueOnce(estado);
      }
      datos.buscarCompleta.mockResolvedValue(estados.at(-1));
    };
    const zeta = solicitud('s', 'Zeta', {
      fechaRespuesta: pasado,
      detalles: [
        detalle('s-h', 'Harina', { precioUnitarioCotizado: 90 }),
        detalle('s-a', 'Azúcar'),
      ],
    });
    const ofertas = [respondida('t', 'Abasto'), zeta, solicitud('v', 'Beta')];
    const abierta = ronda('Abierta', ofertas);
    const cerrada = ronda('Cerrada', ofertas);

    it('cierra, reparte, encarga y avisa', async () => {
      datos.calificaciones.mockResolvedValue([
        { proveedorId: 'Abasto', despacho: 5, precio: 5, calidad: 5 },
      ]);
      alLeer(abierta, abierta, cerrada);

      await servicio.cerrar('r1');

      expect(datos.guardarAdjudicacion).toHaveBeenCalled();
      expect(datos.marcarEncargo).toHaveBeenCalledTimes(1);
      expect(correo.enviar).toHaveBeenCalledTimes(2);
      expect(correo.enviar.mock.calls[1][0].texto).toContain('faltan');
    });

    it('anota los correos que fallan sin frenar el cierre', async () => {
      const aviso = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      correo.enviar.mockRejectedValue(new Error('caída'));
      alLeer(abierta, abierta, cerrada);

      const vista = await servicio.cerrar('r1');

      expect(vista.avisos[0]).toContain('No se pudo enviar el encargo');
      expect(aviso).toHaveBeenCalled();
    });

    it('con el encargo automático apagado solo avisa', async () => {
      configuracion.obtener.mockResolvedValue({
        encargoAutomaticoActivo: false,
      });
      const completo = ronda('Cerrada', [
        respondida('t', 'Abasto', {
          detalles: [
            detalle('t-h', 'Harina', {
              precioUnitarioCotizado: 100,
              cantidadEncargada: 10,
            }),
          ],
        }),
      ]);
      alLeer(abierta, abierta, completo);

      await servicio.cerrar('r1');

      expect(datos.marcarEncargo).not.toHaveBeenCalled();
      expect(correo.enviar).toHaveBeenCalledTimes(1);
      expect(correo.enviar.mock.calls[0][0].texto).not.toContain('faltan');
    });

    it('si otro la cerró primero no hace nada más', async () => {
      alLeer(abierta, cerrada);

      await expect(servicio.cerrar('r1')).resolves.toMatchObject({
        avisos: [],
      });
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('si desaparece al cerrar o al avisar, lo resuelve', async () => {
      alLeer(abierta, null);
      await expect(servicio.cerrar('r1')).rejects.toMatchObject({
        mensaje: 'No encontramos esa cotización.',
      });

      datos.buscarCompleta.mockReset();
      configuracion.obtener.mockResolvedValue({
        encargoAutomaticoActivo: false,
      });
      alLeer(abierta, abierta, null);
      await expect(servicio.cerrar('r1')).rejects.toBeDefined();
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('encarga a mano a quienes ganaron', async () => {
      alLeer(cerrada);

      await servicio.encargar('r1');

      expect(datos.cambiarEstadoRonda).toHaveBeenCalledWith(
        {},
        'r1',
        'Encargada',
      );
      expect(correo.enviar).toHaveBeenCalledTimes(1);
    });

    it.each([
      [null, 'No encontramos esa cotización'],
      [ronda('Encargada', ofertas), 'ya se encargó'],
      [ronda('Cerrada', [solicitud('v', 'Beta')]), 'Nadie cotizó'],
    ])('no encarga (%#)', async (enTransaccion, mensaje) => {
      alLeer(cerrada, enTransaccion);

      await expect(servicio.encargar('r1')).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });

    it.each([new Error('caída'), 'texto'])(
      'cierra las vencidas aunque una falle (%s)',
      async (falla) => {
        const errores = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        datos.abiertasVencidas.mockResolvedValue(['r0', 'r1']);
        datos.bloquear.mockRejectedValueOnce(falla);
        datos.buscarCompleta.mockResolvedValue(cerrada);

        await expect(servicio.cerrarVencidas()).resolves.toBe(1);
        expect(errores).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('reenviar enlace y calificar', () => {
    beforeEach(() => {
      datos.buscarSolicitud.mockResolvedValue(solicitud('s', 'Molino'));
      datos.buscarCompleta.mockResolvedValue(ronda('Abierta', []));
    });

    it.each([
      [true, 'enlace nuevo'],
      [false, 'No se pudo enviar'],
    ])('reenvía el enlace (enviado: %s)', async (enviado, aviso) => {
      cotizaciones.reenviarEnlace.mockResolvedValue(enviado);

      const vista = await servicio.reenviarEnlace('s');

      expect(vista.avisos[0]).toContain(aviso);
    });

    it('no reenvía si ya cerró', async () => {
      datos.buscarSolicitud.mockResolvedValue(
        solicitud('s', 'Molino', { ronda: { estado: 'Cerrada' } }),
      );

      await expect(servicio.reenviarEnlace('s')).rejects.toMatchObject({
        mensaje: expect.stringContaining('ya se cerró'),
      });
    });

    it.each(['reenviarEnlace', 'calificar'] as const)(
      '%s avisa si no existe la solicitud',
      async (metodo) => {
        datos.buscarSolicitud.mockResolvedValue(null);

        await expect(servicio[metodo]('x', {} as never)).rejects.toMatchObject({
          mensaje: expect.stringContaining('solicitud'),
        });
      },
    );

    it('califica solo un encargo', async () => {
      const estrellas = { despacho: 5, precio: 4, calidad: 3 };
      await expect(servicio.calificar('s', estrellas)).rejects.toMatchObject({
        mensaje: expect.stringContaining('Solo se califica'),
      });

      datos.buscarSolicitud.mockResolvedValue(
        solicitud('s', 'Molino', { fechaEncargo: pasado }),
      );
      await servicio.calificar('s', estrellas);

      expect(datos.calificar).toHaveBeenCalledWith(
        's',
        estrellas,
        expect.any(Date),
      );
    });
  });

  it('los controladores delegan y los datos se validan', async () => {
    const dobles = {
      listar: jest.fn(),
      detalle: jest.fn(),
      cerrar: jest.fn(),
      encargar: jest.fn(),
      reenviarEnlace: jest.fn(),
      calificar: jest.fn(),
      verComoProveedor: jest.fn(),
      responder: jest.fn(),
    };
    const interno = new RondasCotizacionController(
      dobles as unknown as RondasCotizacionService,
    );
    const publico = new CotizacionProveedorController(
      dobles as unknown as RondasCotizacionService,
    );
    const nada = {} as never;

    await interno.listar({});
    await interno.listar({ pagina: 2, limite: 5 });
    await interno.detalle('r');
    await interno.cerrar('r');
    await interno.encargar('r');
    await interno.reenviarEnlace('s');
    await interno.calificar('s', nada);
    await publico.ver('t');
    await publico.responder('t', nada);

    expect(dobles.listar).toHaveBeenLastCalledWith(2, 5);
    for (const doble of Object.values(dobles)) {
      expect(doble).toHaveBeenCalled();
    }
    for (const [clase, entrada, campo] of [
      [CalificarEncargoDto, { despacho: 6 }, 'despacho'],
      [ListarRondasDto, { pagina: '0', limite: '5' }, 'pagina'],
      [ResponderCotizacionDto, { items: [{}] }, 'items'],
    ] as const) {
      const errores = await validate(
        plainToInstance(clase as new () => object, entrada),
      );
      expect(errores.map((e) => e.property)).toContain(campo);
    }
  });
});
