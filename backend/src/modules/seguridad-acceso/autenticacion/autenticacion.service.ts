import { Injectable } from '@nestjs/common';
import {
  contrasenaCoincide,
  hashearContrasena,
} from '../../../common/utils/contrasena';
import { normalizarEmail } from '../../../common/utils/email';
import type { Usuario } from '../empleados/entities/usuario.entity';
import { UsuariosService } from '../empleados/usuarios.service';
import {
  Superficie,
  credencialesIncorrectas,
  cuentaBloqueada,
  errorDeCuentaInactiva,
  puedeIngresarPor,
} from './acceso';
import { SesionesService } from './sesiones.service';
import type { IniciarSesionDto } from './dto/iniciar-sesion.dto';
import type {
  PerfilUsuario,
  RespuestaSesion,
} from './dto/respuesta-sesion.dto';

const INTENTOS_MAXIMOS = 5;
const MINUTOS_DE_BLOQUEO = 15;

@Injectable()
export class AutenticacionService {
  /** Hash de relleno para tardar lo mismo cuando el correo no existe (no revela qué cuentas hay). */
  private hashDeRelleno?: Promise<string>;

  constructor(
    private readonly usuarios: UsuariosService,
    private readonly sesiones: SesionesService,
  ) {}

  async iniciarSesion(
    datos: IniciarSesionDto,
    superficie: Superficie,
  ): Promise<RespuestaSesion> {
    const ahora = new Date();
    const usuario = await this.usuarios.buscarPorEmailConCredenciales(
      normalizarEmail(datos.email),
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

    if (!usuario.activo)
      throw await errorDeCuentaInactiva(this.usuarios, usuario);
    if (!puedeIngresarPor(superficie, usuario.rol.nombre)) {
      throw credencialesIncorrectas();
    }

    return this.sesiones.abrirSesion(usuario, ahora);
  }

  async cerrarSesion(sesionId: string): Promise<void> {
    await this.usuarios.cerrarSesion(sesionId);
  }

  async obtenerPerfil(
    usuarioId: string,
    cambioObligatorio: boolean,
  ): Promise<PerfilUsuario> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) throw credencialesIncorrectas();
    return this.sesiones.armarPerfil(usuario, cambioObligatorio);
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

  private async gastarTiempoDeVerificacion(contrasena: string): Promise<false> {
    this.hashDeRelleno ??= hashearContrasena('relleno-sin-uso-1');
    await contrasenaCoincide(contrasena, await this.hashDeRelleno);
    return false;
  }
}
