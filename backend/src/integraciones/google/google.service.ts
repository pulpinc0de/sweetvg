import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { ErrorDeNegocio } from '../../common/errores/excepciones';
import type { Configuracion } from '../../config/configuracion';

/** Datos de identidad que Google certifica en un token. */
export interface IdentidadGoogle {
  email: string;
  nombre: string;
  apellido: string;
}

/**
 * Único punto de contacto con Google. Verifica la firma del token contra las claves públicas
 * de Google, que el token no haya vencido y que haya sido emitido para esta aplicación.
 */
@Injectable()
export class GoogleService {
  private readonly logger = new Logger(GoogleService.name);
  private readonly clientId?: string;
  private readonly cliente = new OAuth2Client();

  constructor(config: ConfigService<{ app: Configuracion }, true>) {
    this.clientId = config.get('app', { infer: true }).google.clientId;
  }

  async validarCredencial(credencial: string): Promise<IdentidadGoogle> {
    if (!this.clientId) {
      throw new ErrorDeNegocio(
        'El ingreso con Google no está disponible en este momento.',
        503,
        'SERVICIO_NO_DISPONIBLE',
      );
    }

    let datos;
    try {
      const ticket = await this.cliente.verifyIdToken({
        idToken: credencial,
        audience: this.clientId,
      });
      datos = ticket.getPayload();
    } catch (error) {
      this.logger.warn(
        `Google rechazó un token: ${error instanceof Error ? error.message : 'error desconocido'}`,
      );
      throw errorDeAutenticacion();
    }

    if (!datos?.email) throw errorDeAutenticacion();
    if (!datos.email_verified) {
      throw new ErrorDeNegocio(
        'Tu cuenta de Google tiene el correo sin verificar. Usá una cuenta con el correo verificado.',
        401,
      );
    }
    const nombreCompleto = datos.name?.trim() ?? '';
    return {
      email: datos.email,
      nombre:
        datos.given_name?.trim() || nombreCompleto || datos.email.split('@')[0],
      apellido: datos.family_name?.trim() || '-',
    };
  }
}

function errorDeAutenticacion(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'No pudimos validar tu cuenta de Google. Intentá de nuevo.',
    401,
  );
}
