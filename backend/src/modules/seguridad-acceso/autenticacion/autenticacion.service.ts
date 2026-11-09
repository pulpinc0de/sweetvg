import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import type { PayloadToken } from '../../../common/guards/usuario-autenticado';
import {
  contrasenaCoincide,
  hashearContrasena,
} from '../../../common/utils/contrasena';
import { hashearToken } from '../../../common/utils/hash-token';
import type { NombreRol } from '../empleados/entities/rol.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import { UsuariosService } from '../empleados/usuarios.service';
import type { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import type {
  PerfilUsuario,
  RespuestaSesion,
} from './dto/respuesta-sesion.dto';

/** Desde qué pantalla se intenta ingresar: el panel interno o la tienda online. */
export type Superficie = 'panel' | 'tienda';

const ROLES_POR_SUPERFICIE: Record<Superficie, NombreRol[]> = {
  panel: ['Administrador', 'Empleado'],
  tienda: ['Cliente'],
};

const INTENTOS_MAXIMOS = 5;
const MINUTOS_DE_BLOQUEO = 15;

const MENSAJE_CREDENCIALES = 'Correo o contraseña incorrectos.';

@Injectable()
export class AutenticacionService {
  /** Hash de relleno para tardar lo mismo cuando el correo no existe (no revela qué cuentas hay). */
  private hashDeRelleno?: Promise<string>;

  constructor(
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
  ) {}

  async iniciarSesion(
    datos: IniciarSesionDto,
    superficie: Superficie,
  ): Promise<RespuestaSesion> {
    const ahora = new Date();
    const usuario = await this.usuarios.buscarPorEmailConCredenciales(
      datos.email.trim().toLowerCase(),
    );
    if (!usuario) {
      await this.gastarTiempoDeVerificacion(datos.contrasena);
      throw credencialesIncorrectas();
    }

    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > ahora) {
      throw cuentaBloqueada(usuario.bloqueadoHasta, ahora);
    }

    const coincide = usuario.contrasena
      ? await contrasenaCoincide(datos.contrasena, usuario.contrasena)
      : await this.gastarTiempoDeVerificacion(datos.contrasena);
    if (!coincide) await this.registrarFallo(usuario, ahora);

    if (!usuario.activo) {
      throw new ErrorDeNegocio(
        'Tu acceso está suspendido. Comunicate con la pastelería.',
        403,
        'SIN_PERMISO',
      );
    }
    // Un cliente no entra al panel ni un empleado a la tienda: mismo mensaje que una clave incorrecta.
    if (!ROLES_POR_SUPERFICIE[superficie].includes(usuario.rol.nombre)) {
      throw credencialesIncorrectas();
    }

    return this.abrirSesion(usuario, ahora);
  }

  async cerrarSesion(sesionId: string): Promise<void> {
    await this.usuarios.cerrarSesion(sesionId);
  }

  async obtenerPerfil(usuarioId: string): Promise<PerfilUsuario> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) throw credencialesIncorrectas();
    return this.armarPerfil(usuario);
  }

  private async registrarFallo(usuario: Usuario, ahora: Date): Promise<never> {
    const intentos = await this.usuarios.sumarIntentoFallido(usuario.id);
    if (intentos >= INTENTOS_MAXIMOS) {
      const bloqueadoHasta = new Date(
        ahora.getTime() + MINUTOS_DE_BLOQUEO * 60_000,
      );
      await this.usuarios.actualizarAcceso(usuario.id, {
        intentosFallidos: 0,
        bloqueadoHasta,
      });
      throw cuentaBloqueada(bloqueadoHasta, ahora);
    }
    throw credencialesIncorrectas();
  }

  private async abrirSesion(
    usuario: Usuario,
    ahora: Date,
  ): Promise<RespuestaSesion> {
    const sesionId = randomUUID();
    const payload: PayloadToken = {
      sub: usuario.id,
      rol: usuario.rol.nombre,
      sid: sesionId,
    };
    const token = await this.jwt.signAsync(payload);
    await this.usuarios.crearSesion({
      id: sesionId,
      usuarioId: usuario.id,
      tokenHash: hashearToken(token),
      fechaInicio: ahora,
    });
    await this.usuarios.actualizarAcceso(usuario.id, {
      intentosFallidos: 0,
      bloqueadoHasta: null,
      ultimoAcceso: ahora,
    });

    const { exp } = this.jwt.decode<{ exp: number }>(token);
    return {
      token,
      expiraEn: new Date(exp * 1000).toISOString(),
      usuario: await this.armarPerfil(usuario),
    };
  }

  private async armarPerfil(usuario: Usuario): Promise<PerfilUsuario> {
    const { persona } = usuario;
    return {
      id: usuario.id,
      nombre: persona.nombre,
      apellido: persona.apellido,
      email: persona.email,
      rol: usuario.rol.nombre,
      cambioObligatorio: await this.usuarios.debeCambiarContrasena(persona.id),
    };
  }

  private async gastarTiempoDeVerificacion(contrasena: string): Promise<false> {
    this.hashDeRelleno ??= hashearContrasena('relleno-sin-uso-1');
    await contrasenaCoincide(contrasena, await this.hashDeRelleno);
    return false;
  }
}

function credencialesIncorrectas(): ErrorDeNegocio {
  return new ErrorDeNegocio(MENSAJE_CREDENCIALES, 401);
}

function cuentaBloqueada(bloqueadoHasta: Date, ahora: Date): ErrorDeNegocio {
  const minutos = Math.max(
    1,
    Math.ceil((bloqueadoHasta.getTime() - ahora.getTime()) / 60_000),
  );
  const unidad = minutos === 1 ? 'minuto' : 'minutos';
  return new ErrorDeNegocio(
    `Por seguridad, el acceso está bloqueado temporalmente. Volvé a intentar en ${minutos} ${unidad}.`,
    429,
    'DEMASIADOS_INTENTOS',
  );
}
