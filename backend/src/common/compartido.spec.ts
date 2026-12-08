import 'reflect-metadata';
import {
  HttpException,
  Logger,
  type ArgumentsHost,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { ValidationError } from 'class-validator';
import { firstValueFrom, of } from 'rxjs';
import { QueryFailedError } from 'typeorm';
import { contextoDeAuditoria } from './auditoria/contexto-auditoria';
import { Publico } from './decorators/publico.decorator';
import { UsuarioActual } from './decorators/usuario-actual.decorator';
import { ErrorDeCampos } from './errores/excepciones';
import { FiltroExcepciones } from './errores/filtro-excepciones';
import { aplanarErroresDeValidacion } from './errores/validacion.pipe';
import { AutenticacionGuard } from './guards/autenticacion.guard';
import type { ValidadorSesion } from './guards/validador-sesion';
import { ContextoAuditoriaInterceptor } from './interceptors/contexto-auditoria.interceptor';
import { transformadorNumerico } from './utils/dinero';
import { minutosDelDia } from './utils/fechas';
import { compararFechas } from './utils/orden-por-fecha';

const http = (peticion: object, respuesta: object = {}) => ({
  switchToHttp: () => ({
    getRequest: () => peticion,
    getResponse: () => respuesta,
  }),
});

describe('FiltroExcepciones: el resto de los casos', () => {
  afterEach(() => jest.restoreAllMocks());

  const responder = (excepcion: unknown) => {
    const json = jest.fn();
    const respuesta = { status: jest.fn(() => ({ json })) };
    new FiltroExcepciones().catch(
      excepcion,
      http({}, respuesta) as unknown as ArgumentsHost,
    );
    return json.mock.calls[0][0] as {
      statusCode: number;
      codigo: string;
      errores: object;
    };
  };

  const deBase = (codigo: string) =>
    Object.assign(new QueryFailedError('x', [], new Error('x')), {
      code: codigo,
    });

  it('devuelve los errores de varios campos', () => {
    expect(responder(new ErrorDeCampos({ a: ['mal'] }))).toMatchObject({
      statusCode: 422,
      errores: { a: ['mal'] },
    });
  });

  it.each([
    [404, 'NO_ENCONTRADO'],
    [429, 'DEMASIADOS_INTENTOS'],
    [502, 'ERROR_INTERNO'],
    [418, 'DATOS_INVALIDOS'],
  ])('traduce el estado %i', (estado, codigo) => {
    expect(responder(new HttpException('x', estado)).codigo).toBe(codigo);
  });

  it('reconoce un duplicado y un rechazo del servidor web', () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    expect(responder(deBase('23505')).statusCode).toBe(409);
    expect(responder(deBase('23503')).statusCode).toBe(500);
    expect(responder({ status: 413 }).statusCode).toBe(413);
    expect(responder({ status: 200 }).statusCode).toBe(500);
    expect(responder({ status: 503 }).statusCode).toBe(500);
    expect(responder(null).statusCode).toBe(500);
    expect(
      responder(Object.assign(new Error('sin pila'), { stack: undefined }))
        .statusCode,
    ).toBe(500);
  });
});

describe('Errores de validación anidados', () => {
  it('arma la ruta completa y usa el mensaje genérico si no hay otro', () => {
    const errores = [
      {
        property: 'items',
        children: [
          {
            property: '0',
            constraints: { reglaRara: '0 is invalid' },
          },
        ],
      },
    ] as ValidationError[];

    expect(Object.keys(aplanarErroresDeValidacion(errores))).toEqual([
      'items.0',
    ]);
  });
});

describe('Sesión en las rutas públicas', () => {
  class Ruta {
    @Publico()
    ruta() {}
  }
  const jwt = new JwtService({ secret: 'x'.repeat(32) });
  const validar = jest.fn();
  const guard = new AutenticacionGuard(new Reflector(), jwt, {
    validar,
  } as unknown as ValidadorSesion);

  const entrar = async (token: string) => {
    const peticion = {
      headers: { authorization: `Bearer ${token}` },
    } as { headers: object; usuario?: unknown };
    await expect(
      guard.canActivate({
        ...http(peticion),
        getHandler: () => new Ruta().ruta,
        getClass: () => Ruta,
      } as unknown as ExecutionContext),
    ).resolves.toBe(true);
    return peticion.usuario;
  };

  it('reconoce a quien está conectado y deja pasar al resto', async () => {
    const valido = jwt.sign({ sub: 'u1' });

    validar.mockResolvedValueOnce({ id: 'u1' });
    await expect(entrar(valido)).resolves.toEqual({ id: 'u1' });
    validar.mockResolvedValueOnce(null);
    await expect(entrar(valido)).resolves.toBeUndefined();
    await expect(entrar('roto')).resolves.toBeUndefined();
  });
});

describe('Decoradores e interceptores', () => {
  it('entrega el usuario de la petición', () => {
    class Controlador {
      ruta(@UsuarioActual() _usuario: unknown) {}
    }
    const argumentos = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      Controlador,
      'ruta',
    ) as Record<string, { factory: (d: unknown, c: unknown) => unknown }>;

    const [{ factory }] = Object.values(argumentos);

    expect(factory(undefined, http({ usuario: 'u1' }))).toBe('u1');
  });

  it.each([
    [
      { usuario: { id: 'u1' }, ip: '::1' },
      { usuarioId: 'u1', ip: '::1' },
    ],
    [{}, { usuarioId: null, ip: null }],
  ])('deja el contexto de auditoría (%#)', async (peticion, esperado) => {
    const siguiente: CallHandler = {
      handle: () => of(null).pipe(),
    };
    let visto: unknown;
    siguiente.handle = () => {
      visto = contextoDeAuditoria();
      return of('listo');
    };

    await expect(
      firstValueFrom(
        new ContextoAuditoriaInterceptor().intercept(
          http(peticion) as unknown as ExecutionContext,
          siguiente,
        ),
      ),
    ).resolves.toBe('listo');
    expect(visto).toEqual(esperado);
  });
});

describe('Utilidades', () => {
  afterEach(() => jest.restoreAllMocks());

  it('convierte los montos de la base a números', () => {
    expect(transformadorNumerico.to(5)).toBe(5);
    expect(transformadorNumerico.from('12.50')).toBe(12.5);
    expect(transformadorNumerico.from(null)).toBeNull();
  });

  it('da los minutos del día de ahora o de una fecha', () => {
    expect(minutosDelDia()).toBeGreaterThanOrEqual(0);
    expect(minutosDelDia(new Date('2026-12-03T13:30:00Z'))).toBe(630);
  });

  it('si el formato no trae la hora, cuenta cero', () => {
    jest
      .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
      .mockReturnValue([]);

    expect(minutosDelDia(new Date())).toBe(0);
  });

  it('deja al final lo que no tiene fecha', () => {
    const fecha = new Date();

    expect(compararFechas(null, fecha)).toBe(1);
    expect(compararFechas(fecha, null)).toBe(-1);
    expect(compararFechas(null, null)).toBe(0);
  });
});
