import 'reflect-metadata';
import {
  Logger,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { lastValueFrom, of } from 'rxjs';
import type { Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { conContextoDeAuditoria } from '../../../common/auditoria/contexto-auditoria';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { AuditoriaController } from './auditoria.controller';
import { AuditoriaService } from './auditoria.service';
import { ConsultasAuditadasInterceptor } from './consultas-auditadas.interceptor';
import {
  ConsultarAuditoriaDto,
  USUARIO_SISTEMA,
} from './dto/consultar-auditoria.dto';
import type { Auditoria } from './entities/auditoria.entity';
import {
  VALOR_PROTEGIDO,
  type DetalleAuditoria,
} from './entities/detalle-auditoria.entity';
import {
  NombreTipoAccion,
  type TipoAccionAuditoria,
} from './entities/tipo-accion-auditoria.entity';

const accion = (id: string, usuario: { id: string } | null, entidad: string) =>
  ({
    id,
    fechaHora: new Date('2026-11-20T12:00:00Z'),
    usuario,
    tipoAccion: { nombre: Object.values(NombreTipoAccion)[0] },
    entidadAfectada: entidad,
    idRegistroAfectado: 'r1',
    direccionIP: '10.0.0.1',
  }) as unknown as Auditoria;

describe('AuditoriaService', () => {
  let auditorias: Record<string, jest.Mock>;
  let detalles: Record<string, jest.Mock>;
  let tipos: { findOneByOrFail: jest.Mock };
  let usuarios: { nombresDeUsuarios: jest.Mock };
  let servicio: AuditoriaService;

  const armar = () => {
    servicio = new AuditoriaService(
      auditorias as unknown as Repository<Auditoria>,
      detalles as unknown as Repository<DetalleAuditoria>,
      tipos as unknown as Repository<TipoAccionAuditoria>,
      usuarios as unknown as UsuariosService,
    );
  };

  beforeEach(() => {
    auditorias = {
      insert: jest.fn(),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    detalles = {
      find: jest.fn(),
      createQueryBuilder: jest.fn(
        () =>
          consultaSimulada({
            getRawMany: [{ auditoriaId: 'a1', campos: '3' }],
          }).builder,
      ),
    };
    tipos = { findOneByOrFail: jest.fn().mockResolvedValue({ id: 't1' }) };
    usuarios = {
      nombresDeUsuarios: jest
        .fn()
        .mockResolvedValue(new Map([['u1', 'Vanesa']])),
    };
    armar();
  });

  const tipo = NombreTipoAccion.ConsultaReporte;
  const guardado = () => auditorias.insert.mock.calls.at(-1)![0] as object;

  it('anota quién y desde dónde según la petición en curso', async () => {
    await conContextoDeAuditoria({ usuarioId: 'u1', ip: '1.1.1.1' }, () =>
      servicio.registrarEvento({ tipo, entidad: 'x'.repeat(80) }),
    );

    expect(guardado()).toMatchObject({
      usuario: { id: 'u1' },
      direccionIP: '1.1.1.1',
      idRegistroAfectado: null,
      entidadAfectada: 'x'.repeat(60),
    });
  });

  it('sin petición no hay usuario ni dirección', async () => {
    await servicio.registrarEvento({ tipo, entidad: 'Venta' });
    await servicio.registrarEvento({ tipo, entidad: 'Venta' });

    expect(guardado()).toMatchObject({ usuario: null, direccionIP: null });
    expect(tipos.findOneByOrFail).toHaveBeenCalledTimes(1);
  });

  it('respeta lo que indica el evento', async () => {
    await servicio.registrarEvento({
      tipo,
      entidad: 'Venta',
      usuarioId: 'u2',
      ip: '2.2.2.2',
      idRegistro: 'r9',
    });

    expect(guardado()).toMatchObject({
      usuario: { id: 'u2' },
      direccionIP: '2.2.2.2',
      idRegistroAfectado: 'r9',
    });
  });

  describe('consultar', () => {
    const consultar = async (
      filtros: ConsultarAuditoriaDto,
      filas: unknown[],
    ) => {
      const consulta = consultaSimulada({
        getManyAndCount: [filas, filas.length],
      });
      auditorias.createQueryBuilder.mockReturnValue(consulta.builder);
      const listado = await servicio.consultar(filtros);
      return { listado, consulta };
    };

    it('muestra quién hizo cada cosa y cuántos campos cambió', async () => {
      const { listado } = await consultar({}, [
        accion('a1', { id: 'u1' }, 'Venta'),
        accion('a2', { id: 'borrado' }, 'Otra'),
        accion('a3', null, 'Pedido'),
      ]);

      expect(
        listado.items.map((i) => [i.usuario, i.campos, i.entidadEtiqueta]),
      ).toEqual([
        ['Vanesa', 3, 'Venta'],
        ['Usuario eliminado', 0, 'Otra'],
        ['Sistema', 0, 'Pedido'],
      ]);
      expect(listado).toMatchObject({ pagina: 1, limite: 50, total: 3 });
    });

    it.each([
      [{ usuarioId: USUARIO_SISTEMA }, 'usuario.id IS NULL'],
      [{ usuarioId: 'u1' }, 'usuario.id = :usuarioId'],
      [{ tipo }, 'tipo.nombre = :tipo'],
      [{ entidad: 'Venta' }, 'auditoria.entidadAfectada = :entidad'],
      [{ registro: 'ab' }, 'auditoria.idRegistroAfectado ILIKE :registro'],
    ])('filtra por %j', async (filtros, condicion) => {
      const { consulta } = await consultar(
        { ...filtros, desde: '2026-11-01', hasta: '2026-11-20' },
        [],
      );

      expect(consulta.textos()).toContain(condicion);
    });

    it('no acepta un período al revés', async () => {
      await expect(
        servicio.consultar({ desde: '2026-02-01', hasta: '2026-01-01' }),
      ).rejects.toMatchObject({ campo: 'hasta' });
    });
  });

  it.each([
    [{ id: 'u1' }, 'Vanesa'],
    [null, 'Sistema'],
  ])('muestra el detalle sin revelar lo protegido (%j)', async (u, nombre) => {
    auditorias.findOne.mockResolvedValue(accion('a1', u, 'Usuario'));
    detalles.find.mockResolvedValue([
      { campoModificado: 'nombre', valorAnterior: 'a', valorNuevo: 'b' },
      {
        campoModificado: 'contrasena',
        valorAnterior: VALOR_PROTEGIDO,
        valorNuevo: null,
      },
      {
        campoModificado: 'token',
        valorAnterior: null,
        valorNuevo: VALOR_PROTEGIDO,
      },
    ]);

    const visto = await servicio.detalle('a1');

    expect(visto.usuario).toBe(nombre);
    expect(visto.campos).toBe(3);
    expect(visto.detalle.map((d) => d.protegido)).toEqual([false, true, true]);
    expect(visto.detalle[1].valorAnterior).toBeNull();
  });

  it('avisa si la acción no existe', async () => {
    auditorias.findOne.mockResolvedValue(null);

    await expect(servicio.detalle('x')).rejects.toMatchObject({
      mensaje: 'No encontramos esa acción.',
    });
  });

  it('ofrece los filtros ordenados', async () => {
    auditorias.createQueryBuilder
      .mockReturnValueOnce(
        consultaSimulada({
          getRawMany: [{ entidad: 'Venta' }, { entidad: 'CierreCaja' }],
        }).builder,
      )
      .mockReturnValueOnce(
        consultaSimulada({
          getRawMany: [{ usuarioId: 'u1' }, { usuarioId: 'u2' }],
        }).builder,
      );
    usuarios.nombresDeUsuarios.mockResolvedValue(
      new Map([
        ['u1', 'Vanesa'],
        ['u2', 'Ana'],
      ]),
    );

    const opciones = await servicio.opciones();

    expect(opciones.entidades.map((e) => e.etiqueta)).toEqual([
      'Cierre de caja',
      'Venta',
    ]);
    expect(opciones.usuarios.map((u) => u.etiqueta)).toEqual([
      'Sistema',
      'Ana',
      'Vanesa',
    ]);
  });

  it('el controlador delega y los filtros se validan', async () => {
    const dobles = {
      consultar: jest.fn(),
      opciones: jest.fn(),
      detalle: jest.fn(),
    };
    const controlador = new AuditoriaController(
      dobles as unknown as AuditoriaService,
    );

    await controlador.consultar({});
    await controlador.opciones();
    await controlador.detalle('a1');
    const errores = await validate(
      plainToInstance(ConsultarAuditoriaDto, {
        pagina: '0',
        limite: '10',
        registro: ' a ',
      }),
    );

    expect(dobles.detalle).toHaveBeenCalledWith('a1');
    expect(errores.map((e) => e.property)).toEqual(['pagina']);
  });
});

describe('ConsultasAuditadasInterceptor', () => {
  const auditoria = { registrarEvento: jest.fn() };
  const reflector = { get: jest.fn() };
  const interceptor = new ConsultasAuditadasInterceptor(
    reflector as unknown as Reflector,
    auditoria as unknown as AuditoriaService,
  );
  const siguiente: CallHandler = { handle: () => of('respuesta') };
  const llamar = (ruta: string) =>
    lastValueFrom(
      interceptor.intercept(
        {
          getHandler: () => llamar,
          switchToHttp: () => ({ getRequest: () => ({ path: ruta }) }),
        } as unknown as ExecutionContext,
        siguiente,
      ),
    );

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.get.mockReturnValue('Reporte de ventas');
    auditoria.registrarEvento.mockResolvedValue(undefined);
  });

  it('no anota lo que no está marcado', async () => {
    reflector.get.mockReturnValue(undefined);

    await expect(llamar('/x')).resolves.toBe('respuesta');
    expect(auditoria.registrarEvento).not.toHaveBeenCalled();
  });

  it.each([
    ['/reportes/ventas', NombreTipoAccion.ConsultaReporte],
    ['/reportes/ventas/pdf', NombreTipoAccion.ExportacionReporte],
    ['/reportes/ventas/excel', NombreTipoAccion.ExportacionReporte],
  ])('anota %s', async (ruta, tipo) => {
    await llamar(ruta);

    expect(auditoria.registrarEvento).toHaveBeenCalledWith({
      tipo,
      entidad: 'Reporte de ventas',
    });
  });

  it.each([new Error('caída'), 'texto'])(
    'si no se puede anotar, el reporte igual se entrega (%s)',
    async (falla) => {
      const registro = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      auditoria.registrarEvento.mockRejectedValue(falla);

      await expect(llamar('/x')).resolves.toBe('respuesta');
      await new Promise((resolver) => setImmediate(resolver));

      expect(registro).toHaveBeenCalled();
      registro.mockRestore();
    },
  );
});
