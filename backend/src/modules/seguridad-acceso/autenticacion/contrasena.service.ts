import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import {
  contrasenaCoincide,
  hashearContrasena,
} from '../../../common/utils/contrasena';
import { normalizarEmail } from '../../../common/utils/email';
import { hashearToken } from '../../../common/utils/hash-token';
import type { Configuracion } from '../../../config/configuracion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import { plantillaRecuperarContrasena } from '../../../integraciones/correo/plantillas/recuperar-contrasena.plantilla';
import { UsuariosService } from '../empleados/usuarios.service';
import type { CambiarContrasenaDto } from './dto/cambiar-contrasena.dto';
import type { RestablecerContrasenaDto } from './dto/recuperar-contrasena.dto';
import type { Superficie } from './acceso';

const MINUTOS_DE_VALIDEZ_DEL_ENLACE = 30;
const PROPOSITO_RECUPERACION = 'recuperar-contrasena';

const MENSAJE_RECUPERACION =
  'Si el correo está registrado, recibirás un enlace en breve.';

/** Recuperar la contraseña con un enlace por correo (UC "Recuperar") y cambiarla estando dentro (UC "Cambiar"). */
@Injectable()
export class ContrasenaService {
  private readonly logger = new Logger(ContrasenaService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
    private readonly correo: CorreoService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** Responde siempre lo mismo, exista o no la cuenta, para no revelar qué correos están registrados. */
  async solicitarRecuperacion(
    emailIngresado: string,
  ): Promise<{ mensaje: string }> {
    const usuario = await this.usuarios.buscarPorEmailConCredenciales(
      normalizarEmail(emailIngresado),
    );
    if (usuario?.activo) {
      try {
        const { token, tokenHash, expira } = await this.emitirToken(usuario.id);
        await this.usuarios.guardarTokenDeUnSoloUso(usuario.id, {
          tokenHash,
          expira,
        });
        await this.correo.enviar(
          plantillaRecuperarContrasena({
            para: usuario.persona.email as string,
            nombre: usuario.persona.nombre,
            enlace: `${this.urlFrontend}/restablecer-contrasena?token=${encodeURIComponent(token)}`,
            minutosDeValidez: MINUTOS_DE_VALIDEZ_DEL_ENLACE,
          }),
        );
      } catch (error) {
        // Se responde igual para no revelar si la cuenta existe; el problema queda en el registro.
        this.logger.error(
          `No se pudo enviar el enlace de recuperación: ${String(error)}`,
        );
      }
    }
    return { mensaje: MENSAJE_RECUPERACION };
  }

  /** Dice si el enlace sirve, sin gastarlo: la pantalla lo usa antes de mostrar el formulario. */
  async validarEnlace(token: string): Promise<void> {
    const usuarioId = await this.leerUsuarioDelToken(token);
    const vigente = await this.usuarios.enlaceDeRecuperacionVigente(
      usuarioId,
      hashearToken(token),
    );
    if (!vigente) throw enlaceInvalido();
  }

  async restablecer(
    datos: RestablecerContrasenaDto,
  ): Promise<{ mensaje: string; origen: Superficie }> {
    const usuarioId = await this.leerUsuarioDelToken(datos.token);
    const contrasenaHash = await hashearContrasena(datos.nuevaContrasena);
    const cambiada = await this.usuarios.cambiarContrasenaConToken(
      usuarioId,
      hashearToken(datos.token),
      contrasenaHash,
    );
    if (!cambiada) throw enlaceInvalido();

    // Quien olvidó su clave puede no ser el único con acceso: se cierran todas las sesiones abiertas.
    await this.usuarios.cerrarSesionesDeUsuario(usuarioId);
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) throw enlaceInvalido();
    await this.usuarios.completarPrimerLogin(usuario.persona.id);

    return {
      mensaje: 'Tu contraseña se actualizó. Ya podés iniciar sesión.',
      origen: usuario.rol.nombre === 'Cliente' ? 'tienda' : 'panel',
    };
  }

  async cambiar(
    actual: UsuarioAutenticado,
    datos: CambiarContrasenaDto,
  ): Promise<{ mensaje: string }> {
    const usuario = await this.usuarios.buscarPorIdConCredenciales(actual.id);
    if (!usuario) {
      throw new ErrorDeNegocio(
        'Tu sesión terminó o no es válida. Iniciá sesión de nuevo.',
        401,
        'SESION_REQUERIDA',
      );
    }
    if (!usuario.contrasena) {
      throw new ErrorDeNegocio(
        'Tu cuenta ingresa con Google y no tiene una contraseña para cambiar. Si querés crear una, usá "Olvidé mi contraseña".',
        409,
      );
    }
    if (
      !(await contrasenaCoincide(datos.contrasenaActual, usuario.contrasena))
    ) {
      throw new ErrorDeCampo(
        'contrasenaActual',
        'La contraseña actual no es correcta.',
      );
    }
    if (await contrasenaCoincide(datos.nuevaContrasena, usuario.contrasena)) {
      throw new ErrorDeCampo(
        'nuevaContrasena',
        'La nueva contraseña debe ser distinta de la actual.',
      );
    }

    await this.usuarios.actualizarContrasena(
      usuario.id,
      await hashearContrasena(datos.nuevaContrasena),
    );
    await this.usuarios.completarPrimerLogin(usuario.persona.id);
    // Las demás sesiones abiertas dejan de servir; la actual sigue.
    await this.usuarios.cerrarSesionesDeUsuario(usuario.id, actual.sesionId);
    return { mensaje: 'Tu contraseña se cambió correctamente.' };
  }

  private async emitirToken(usuarioId: string) {
    const token = await this.jwt.signAsync(
      { sub: usuarioId, proposito: PROPOSITO_RECUPERACION, jti: randomUUID() },
      { expiresIn: MINUTOS_DE_VALIDEZ_DEL_ENLACE * 60 },
    );
    return {
      token,
      tokenHash: hashearToken(token),
      expira: new Date(Date.now() + MINUTOS_DE_VALIDEZ_DEL_ENLACE * 60_000),
    };
  }

  private async leerUsuarioDelToken(token: string): Promise<string> {
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        proposito?: string;
      }>(token);
      if (payload.proposito !== PROPOSITO_RECUPERACION) throw enlaceInvalido();
      return payload.sub;
    } catch {
      throw enlaceInvalido();
    }
  }
}

function enlaceInvalido(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'El enlace venció o ya fue utilizado. Podés pedir uno nuevo.',
    410,
  );
}
