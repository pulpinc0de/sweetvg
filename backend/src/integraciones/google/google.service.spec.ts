import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import type { Configuracion } from '../../config/configuracion';
import { GoogleService } from './google.service';

jest.mock('google-auth-library', () => {
  const verifyIdToken = jest.fn();
  return {
    OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken })),
  };
});

function crearServicio(clientId?: string) {
  const config = {
    get: () => ({ google: { clientId } }),
  } as unknown as ConfigService<{ app: Configuracion }, true>;
  const servicio = new GoogleService(config);
  const verifyIdToken = (OAuth2Client as unknown as jest.Mock).mock.results.at(
    -1,
  )?.value.verifyIdToken as jest.Mock;
  return { servicio, verifyIdToken };
}

const respuesta = (datos: object) => ({ getPayload: () => datos });

describe('GoogleService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sin GOOGLE_CLIENT_ID informa que el ingreso con Google no está disponible', async () => {
    const { servicio, verifyIdToken } = crearServicio();
    await expect(servicio.validarCredencial('token')).rejects.toMatchObject({
      codigo: 'SERVICIO_NO_DISPONIBLE',
    });
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('pide a Google verificar el token para esta aplicación y devuelve la identidad', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockResolvedValue(
      respuesta({
        email: 'ana@gmail.com',
        email_verified: true,
        given_name: 'Ana',
        family_name: 'Paz',
      }),
    );

    await expect(servicio.validarCredencial('token')).resolves.toEqual({
      email: 'ana@gmail.com',
      nombre: 'Ana',
      apellido: 'Paz',
    });
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'token',
      audience: 'cliente-123',
    });
  });

  it('si Google no informa el apellido usa un guion, y el nombre completo si falta el nombre', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockResolvedValue(
      respuesta({
        email: 'ana@gmail.com',
        email_verified: true,
        name: 'Ana Paz',
      }),
    );
    await expect(servicio.validarCredencial('token')).resolves.toMatchObject({
      nombre: 'Ana Paz',
      apellido: '-',
    });
  });

  it('rechaza un token inválido, vencido o emitido para otra aplicación, sin mostrar detalles', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockRejectedValue(
      new Error('Wrong recipient, payload audience != requiredAudience'),
    );
    await expect(servicio.validarCredencial('token')).rejects.toMatchObject({
      mensaje: 'No pudimos validar tu cuenta de Google. Intentá de nuevo.',
    });
  });

  it('rechaza si Google no pudo responder (por ejemplo, tiempo agotado)', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockRejectedValue(new Error('ETIMEDOUT'));
    await expect(servicio.validarCredencial('token')).rejects.toMatchObject({
      mensaje: 'No pudimos validar tu cuenta de Google. Intentá de nuevo.',
    });
  });

  it('rechaza una cuenta con el correo sin verificar', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockResolvedValue(
      respuesta({ email: 'ana@gmail.com', email_verified: false }),
    );
    await expect(servicio.validarCredencial('token')).rejects.toMatchObject({
      mensaje: expect.stringContaining('correo sin verificar'),
    });
  });

  it('rechaza un token sin correo', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockResolvedValue(respuesta({ email_verified: true }));
    await expect(servicio.validarCredencial('token')).rejects.toBeDefined();
  });

  it('anota un rechazo que no es un Error', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockRejectedValue('rechazado');

    await expect(servicio.validarCredencial('token')).rejects.toBeDefined();
  });

  it('sin ningún nombre usa la parte inicial del correo', async () => {
    const { servicio, verifyIdToken } = crearServicio('cliente-123');
    verifyIdToken.mockResolvedValue(
      respuesta({ email: 'ana@x.test', email_verified: true }),
    );

    await expect(servicio.validarCredencial('token')).resolves.toMatchObject({
      nombre: 'ana',
      apellido: '-',
    });
  });
});
