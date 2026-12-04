import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { MailService } from '@sendgrid/mail';
import { CorreoService } from './correo.service';

const crear = (apiKey?: string) =>
  new CorreoService({
    get: () => ({ entorno: 'test', correo: { apiKey, remitente: 'r@x.test' } }),
  } as unknown as ConfigService<never, true>);

const mensaje = {
  para: 'a@x.test',
  asunto: 'Hola',
  texto: 'texto',
  html: '<p>texto</p>',
  adjuntos: [
    {
      nombre: 'pedido.pdf',
      tipoContenido: 'application/pdf',
      contenido: Buffer.from('x'),
    },
  ],
};

describe('CorreoService: adjuntos', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sin clave nombra los adjuntos en la consola', async () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await crear().enviar(mensaje);
    await crear().enviar({ ...mensaje, adjuntos: [] });

    expect(aviso.mock.calls[0][0]).toContain('Adjuntos: pedido.pdf');
    expect(aviso.mock.calls[1][0]).not.toContain('Adjuntos');
  });

  it('los envía codificados', async () => {
    jest.spyOn(MailService.prototype, 'setApiKey').mockImplementation();
    const enviar = jest
      .spyOn(MailService.prototype, 'send')
      .mockResolvedValue([] as never);

    await crear('SG.prueba').enviar(mensaje);

    expect(enviar.mock.calls[0][0]).toMatchObject({
      attachments: [{ filename: 'pedido.pdf', content: 'eA==' }],
    });
  });

  it('una falla que no es un Error igual se anota', async () => {
    jest.spyOn(MailService.prototype, 'setApiKey').mockImplementation();
    jest.spyOn(MailService.prototype, 'send').mockRejectedValue(null);
    const errores = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    await expect(crear('SG.prueba').enviar(mensaje)).rejects.toBeDefined();
    expect(errores).toHaveBeenCalledWith(
      expect.stringContaining('error desconocido'),
    );
  });
});
