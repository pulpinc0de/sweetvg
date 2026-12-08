import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '@sendgrid/mail';
import type { Configuracion } from '../../config/configuracion';
import { CorreoService } from './correo.service';
import { plantillaVerificarCorreo } from './plantillas/verificar-correo.plantilla';

jest.mock('@sendgrid/mail', () => {
  const send = jest.fn();
  const setApiKey = jest.fn();
  return {
    MailService: jest.fn().mockImplementation(() => ({ send, setApiKey })),
  };
});

const mensaje = plantillaVerificarCorreo({
  para: 'ana@correo.com',
  nombre: 'Ana',
  enlace: 'http://localhost:3001/verificar?token=abc',
  minutosDeValidez: 30,
});

function crearServicio(
  entorno: string,
  apiKey?: string,
): { servicio: CorreoService; send: jest.Mock } {
  const config = {
    get: () => ({
      entorno,
      correo: { apiKey, remitente: 'tienda@sweetvg.ar' },
    }),
  } as unknown as ConfigService<{ app: Configuracion }, true>;
  const servicio = new CorreoService(config);
  const instancia = (MailService as unknown as jest.Mock).mock.results.at(-1)
    ?.value as { send: jest.Mock } | undefined;
  return { servicio, send: instancia?.send ?? jest.fn() };
}

describe('CorreoService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('con clave envía el correo por SendGrid con el remitente configurado', async () => {
    const { servicio, send } = crearServicio('development', 'SG.clave');
    send.mockResolvedValue([{}]);
    await servicio.enviar(mensaje);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ana@correo.com',
        from: 'tienda@sweetvg.ar',
        subject: mensaje.asunto,
      }),
    );
  });

  it('sin clave y fuera de producción no falla (el correo queda en la consola)', async () => {
    const { servicio } = crearServicio('development');
    await expect(servicio.enviar(mensaje)).resolves.toBeUndefined();
  });

  it('sin clave en producción informa que el servicio no está disponible', async () => {
    const { servicio } = crearServicio('production');
    await expect(servicio.enviar(mensaje)).rejects.toMatchObject({
      codigo: 'SERVICIO_NO_DISPONIBLE',
    });
  });

  it('anota en el registro el motivo que informa SendGrid, pero no el contenido del correo', async () => {
    const registro = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const { servicio, send } = crearServicio('production', 'SG.clave');
    send.mockRejectedValue(
      Object.assign(new Error('Forbidden'), {
        response: {
          body: {
            errors: [
              {
                message:
                  'The from address does not match a verified Sender Identity.',
              },
            ],
          },
        },
      }),
    );
    await expect(servicio.enviar(mensaje)).rejects.toBeDefined();
    const texto = String(registro.mock.calls[0][0]);
    expect(texto).toContain('Forbidden');
    expect(texto).toContain('verified Sender Identity');
    expect(texto).not.toContain(mensaje.texto);
    expect(texto).not.toContain('ana@correo.com');
    registro.mockRestore();
  });

  it('si SendGrid falla, informa el problema sin mostrar detalles técnicos', async () => {
    const { servicio, send } = crearServicio('production', 'SG.clave');
    send.mockRejectedValue(new Error('401 Unauthorized datos internos'));
    await expect(servicio.enviar(mensaje)).rejects.toMatchObject({
      codigo: 'SERVICIO_NO_DISPONIBLE',
      mensaje: expect.not.stringContaining('401'),
    });
  });
});

describe('plantillaVerificarCorreo', () => {
  it('incluye el enlace y el plazo, y escapa el nombre en el HTML', () => {
    const m = plantillaVerificarCorreo({
      para: 'x@y.com',
      nombre: '<b>Ana</b>',
      enlace: 'http://localhost/v?token=1&x=2',
      minutosDeValidez: 30,
    });
    expect(m.texto).toContain('http://localhost/v?token=1&x=2');
    expect(m.texto).toContain('30 minutos');
    expect(m.html).not.toContain('<b>Ana</b>');
    expect(m.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
    expect(m.html).toContain('token=1&amp;x=2');
  });
});
