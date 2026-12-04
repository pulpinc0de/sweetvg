import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { conContextoDeAuditoria } from '../common/auditoria/contexto-auditoria';
import { informarContextoEnCadaConexion } from '../database/contexto-en-conexion';
import { crearOpcionesDeConexion } from '../database/opciones-conexion';
import { SaludController } from '../salud/salud.controller';
import { SaludService } from '../salud/salud.service';
import { direccionBase, leerConfiguracion } from './configuracion';
import { validarEntorno } from './variables-entorno';

const entorno = {
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_NAME: 'sweetvg',
  DB_USER: 'usuario',
  DB_PASSWORD: 'clave',
  JWT_SECRET: 'x'.repeat(32),
};

describe('Configuración', () => {
  it('completa lo que falta con valores por defecto', () => {
    expect(leerConfiguracion(entorno)).toMatchObject({
      entorno: 'development',
      puerto: 3000,
      baseDeDatos: { puerto: 5432 },
      jwt: { expiracion: '8h' },
      correo: { apiKey: undefined },
      almacenamiento: { url: undefined, bucket: undefined },
    });
  });

  it('toma los datos de los servicios externos', () => {
    const completa = leerConfiguracion({
      ...entorno,
      SENDGRID_API_KEY: 'a',
      GOOGLE_CLIENT_ID: 'b',
      MERCADOPAGO_ACCESS_TOKEN: 'c',
      MERCADOPAGO_WEBHOOK_SECRET: 'd',
      SUPABASE_URL: 'https://x.supabase.co/',
      SUPABASE_SERVICE_KEY: 'e',
      SUPABASE_BUCKET: 'f',
    });

    expect(completa).toMatchObject({
      correo: { apiKey: 'a' },
      google: { clientId: 'b' },
      mercadoPago: { accessToken: 'c', webhookSecret: 'd' },
      almacenamiento: {
        url: 'https://x.supabase.co',
        claveServicio: 'e',
        bucket: 'f',
      },
    });
  });

  it('lee las variables del sistema si no se le pasan otras', () => {
    const anterior = process.env;
    process.env = { ...entorno };

    expect(leerConfiguracion().baseDeDatos.nombre).toBe('sweetvg');
    process.env = anterior;
  });

  it('dice qué variables faltan', () => {
    expect(() => validarEntorno({})).toThrow('DB_HOST');
  });

  it.each([
    ['sin-protocolo/', 'sin-protocolo'],
    ['file:///carpeta/', 'file:///carpeta'],
    ['   ', undefined],
  ])('con una dirección rara (%s) no falla', (direccion, esperada) => {
    expect(direccionBase(direccion)).toBe(esperada);
  });
});

describe('Conexión a la base', () => {
  it('arma las opciones sin cambiar el esquema solo', () => {
    const opciones = crearOpcionesDeConexion({
      host: 'h',
      puerto: 1,
      nombre: 'n',
      usuario: 'u',
      contrasena: 'c',
    });

    expect(opciones).toMatchObject({ type: 'postgres', synchronize: false });
    expect(String(opciones.migrations)).toContain(join('migrations', '*'));
  });

  it('crea la fuente de datos para las migraciones', () => {
    const anterior = process.env;
    process.env = { ...entorno };

    jest.isolateModules(() => {
      const fuente = require('../database/data-source') as {
        default: DataSource;
      };
      expect(fuente.default.options.database).toBe('sweetvg');
    });
    process.env = anterior;
  });

  it('informa quién hace el pedido en cada conexión nueva', async () => {
    const query = jest.fn();
    const conectar = jest.fn(() => Promise.resolve({ query }));
    class Runner {
      databaseConnection?: unknown;
      databaseConnectionPromise?: Promise<unknown>;
      connect(): Promise<unknown> {
        return conectar();
      }
      release() {
        return Promise.resolve();
      }
    }
    const fuente = {
      createQueryRunner: () => new Runner(),
    } as unknown as DataSource;

    informarContextoEnCadaConexion(fuente);
    informarContextoEnCadaConexion(fuente);

    await conContextoDeAuditoria({ usuarioId: 'u1', ip: '::1' }, () =>
      new Runner().connect(),
    );
    const runner = new Runner();
    await runner.connect();
    await runner.connect();
    runner.databaseConnectionPromise = undefined;
    runner.databaseConnection = {};
    await runner.connect();

    expect(query.mock.calls.map((c) => c[1])).toEqual([
      ['u1', '::1'],
      ['', ''],
    ]);
    expect(conectar).toHaveBeenCalledTimes(4);
  });
});

describe('Estado del servicio', () => {
  const dataSource = { query: jest.fn() };
  const controlador = new SaludController(
    new SaludService(dataSource as unknown as DataSource),
  );

  afterEach(() => jest.restoreAllMocks());

  it('informa que la base responde', async () => {
    dataSource.query.mockResolvedValue([]);

    await expect(controlador.verificar()).resolves.toEqual({
      estado: 'ok',
      baseDeDatos: 'conectada',
    });
  });

  it.each([new Error('caída'), 'texto'])(
    'avisa si la base no responde (%s)',
    async (falla) => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      dataSource.query.mockRejectedValue(falla);

      await expect(controlador.verificar()).rejects.toMatchObject({
        codigo: 'SERVICIO_NO_DISPONIBLE',
      });
    },
  );
});
