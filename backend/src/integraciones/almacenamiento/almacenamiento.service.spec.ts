import type { ConfigService } from '@nestjs/config';
import { ErrorDeNegocio } from '../../common/errores/excepciones';
import type { Configuracion } from '../../config/configuracion';
import { AlmacenamientoService } from './almacenamiento.service';

const URL_BASE = 'https://proyecto.supabase.co';

function crearServicio(
  almacenamiento: Partial<Configuracion['almacenamiento']> = {},
) {
  const config = {
    get: () => ({
      almacenamiento: {
        url: URL_BASE,
        claveServicio: 'sb_secret_de_prueba',
        bucket: 'referencias',
        ...almacenamiento,
      },
    }),
  } as unknown as ConfigService<{ app: Configuracion }, true>;
  return new AlmacenamientoService(config);
}

/** El código de estado HTTP del error: lo que ve quien llama a la API. */
const estadoDe = (error: unknown) =>
  error instanceof ErrorDeNegocio ? error.getStatus() : undefined;

async function falla(promesa: Promise<unknown>): Promise<unknown> {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  throw new Error('Se esperaba un error y no hubo ninguno');
}

function simularRespuesta(estado: number, cuerpo: unknown = {}) {
  return jest.spyOn(global, 'fetch').mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(cuerpo), {
        status: estado,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );
}

afterEach(() => jest.restoreAllMocks());

describe('AlmacenamientoService', () => {
  describe('sin configurar', () => {
    it.each([
      ['la dirección', { url: undefined }],
      ['la clave', { claveServicio: undefined }],
      ['el bucket', { bucket: undefined }],
    ])(
      'si falta %s, avisa que no está disponible y no llama a nadie',
      async (_nombre, faltante) => {
        const fetchSimulado = simularRespuesta(200);

        const error = await falla(
          crearServicio(faltante).guardar(
            'a.png',
            Buffer.from('x'),
            'image/png',
          ),
        );

        expect(estadoDe(error)).toBe(503);
        expect(fetchSimulado).not.toHaveBeenCalled();
      },
    );
  });

  describe('guardar', () => {
    it('sube el archivo al bucket, sin pisar uno existente, con la clave en la cabecera apikey', async () => {
      const fetchSimulado = simularRespuesta(200);

      await crearServicio().guardar(
        'solicitudes/abc/foto 1.png',
        Buffer.from('contenido'),
        'image/png',
      );

      const [direccion, opciones] = fetchSimulado.mock.calls[0];
      expect(direccion).toBe(
        `${URL_BASE}/storage/v1/object/referencias/solicitudes/abc/foto%201.png`,
      );
      expect(opciones?.method).toBe('POST');
      expect(opciones?.headers).toMatchObject({
        apikey: 'sb_secret_de_prueba',
        'Content-Type': 'image/png',
        'x-upsert': 'false',
      });
      // Las claves nuevas no son tokens: no van en Authorization.
      expect(opciones?.headers).not.toHaveProperty('Authorization');
    });

    it('con una clave de tipo token (JWT), también la manda en Authorization', async () => {
      const fetchSimulado = simularRespuesta(200);

      await crearServicio({ claveServicio: 'eyJabc.def.ghi' }).guardar(
        'a.png',
        Buffer.from('x'),
        'image/png',
      );

      expect(fetchSimulado.mock.calls[0][1]?.headers).toMatchObject({
        Authorization: 'Bearer eyJabc.def.ghi',
      });
    });

    it('si el servicio responde con error, avisa sin mostrar detalles técnicos', async () => {
      simularRespuesta(400, { message: 'The resource already exists' });

      const error = await falla(
        crearServicio().guardar('a.png', Buffer.from('x'), 'image/png'),
      );

      expect(error).toBeInstanceOf(ErrorDeNegocio);
      expect(estadoDe(error)).toBe(503);
      expect((error as ErrorDeNegocio).mensaje).not.toContain('resource');
    });

    it('si no hay conexión, avisa que no se pudo guardar', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNRESET'));

      const error = await falla(
        crearServicio().guardar('a.png', Buffer.from('x'), 'image/png'),
      );

      expect(estadoDe(error)).toBe(503);
    });
  });

  describe('urlFirmada', () => {
    it('pide una dirección con vencimiento y la devuelve completa', async () => {
      const fetchSimulado = simularRespuesta(200, {
        signedURL: '/object/sign/referencias/a.png?token=t0k3n',
      });

      const direccion = await crearServicio().urlFirmada('a.png', 300);

      expect(direccion).toBe(
        `${URL_BASE}/storage/v1/object/sign/referencias/a.png?token=t0k3n`,
      );
      const [pedido, opciones] = fetchSimulado.mock.calls[0];
      expect(pedido).toBe(
        `${URL_BASE}/storage/v1/object/sign/referencias/a.png`,
      );
      expect(JSON.parse(opciones?.body as string)).toEqual({ expiresIn: 300 });
    });

    it('si la respuesta ya trae el prefijo /storage/v1, no lo duplica', async () => {
      simularRespuesta(200, {
        signedURL: '/storage/v1/object/sign/referencias/a.png?token=t',
      });

      await expect(crearServicio().urlFirmada('a.png')).resolves.toBe(
        `${URL_BASE}/storage/v1/object/sign/referencias/a.png?token=t`,
      );
    });

    it('si la respuesta no trae la dirección, avisa', async () => {
      simularRespuesta(200, {});

      const error = await falla(crearServicio().urlFirmada('a.png'));

      expect(estadoDe(error)).toBe(503);
    });
  });

  describe('eliminar', () => {
    it('borra los archivos indicados', async () => {
      const fetchSimulado = simularRespuesta(200, []);

      await crearServicio().eliminar(['a.png', 'b/c.png']);

      const [direccion, opciones] = fetchSimulado.mock.calls[0];
      expect(direccion).toBe(`${URL_BASE}/storage/v1/object/referencias`);
      expect(opciones?.method).toBe('DELETE');
      expect(JSON.parse(opciones?.body as string)).toEqual({
        prefixes: ['a.png', 'b/c.png'],
      });
    });

    it('sin archivos, no llama a nadie', async () => {
      const fetchSimulado = simularRespuesta(200);

      await crearServicio().eliminar([]);

      expect(fetchSimulado).not.toHaveBeenCalled();
    });
  });
});
