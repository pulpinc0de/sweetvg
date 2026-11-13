import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ErrorDeNegocio } from '../errores/excepciones';
import { ES_PUBLICO } from '../decorators/publico.decorator';
import { PERMITE_CONTRASENA_PROVISORIA } from '../decorators/permite-contrasena-provisoria.decorator';
import type { PeticionAutenticada } from '../decorators/usuario-actual.decorator';
import type { PayloadToken, UsuarioAutenticado } from './usuario-autenticado';
import { ValidadorSesion } from './validador-sesion';

const MENSAJE_SESION_REQUERIDA =
  'Tu sesión terminó o no es válida. Iniciá sesión de nuevo.';

/**
 * Exige una sesión válida en toda ruta que no esté marcada con `@Publico()`. En las públicas, si
 * llega una sesión válida igual se identifica al usuario (por ejemplo, el catálogo muestra los
 * precios solo a quien ingresó); si no llega o no es válida, se sigue sin usuario.
 * Verifica la firma y el vencimiento del JWT y que la sesión siga activa en el servidor.
 */
@Injectable()
export class AutenticacionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly validadorSesion: ValidadorSesion,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const objetivos = [contexto.getHandler(), contexto.getClass()];
    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    if (this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, objetivos)) {
      const token = extraerToken(peticion.headers.authorization);
      if (token)
        peticion.usuario = (await this.identificar(token)) ?? undefined;
      return true;
    }

    const token = extraerToken(peticion.headers.authorization);
    if (!token) throw sesionRequerida();

    let payload: PayloadToken;
    try {
      payload = await this.jwt.verifyAsync<PayloadToken>(token);
    } catch {
      throw sesionRequerida();
    }

    const usuario = await this.validadorSesion.validar(payload, token);
    if (!usuario) throw sesionRequerida();

    const permiteProvisoria = this.reflector.getAllAndOverride<boolean>(
      PERMITE_CONTRASENA_PROVISORIA,
      objetivos,
    );
    if (usuario.cambioObligatorio && !permiteProvisoria) {
      throw new ErrorDeNegocio(
        'Tenés que cambiar tu contraseña provisoria antes de continuar.',
        403,
        'SIN_PERMISO',
      );
    }

    peticion.usuario = usuario;
    return true;
  }

  /** El usuario de un token válido con su sesión activa, o `null`. No lanza errores. */
  private async identificar(token: string): Promise<UsuarioAutenticado | null> {
    try {
      const payload = await this.jwt.verifyAsync<PayloadToken>(token);
      return await this.validadorSesion.validar(payload, token);
    } catch {
      return null;
    }
  }
}

function extraerToken(encabezado: string | undefined): string | null {
  const [tipo, token] = encabezado?.split(' ') ?? [];
  return tipo === 'Bearer' && token ? token : null;
}

function sesionRequerida(): ErrorDeNegocio {
  return new ErrorDeNegocio(MENSAJE_SESION_REQUERIDA, 401, 'SESION_REQUERIDA');
}
