import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import type { PayloadToken } from '../../../common/guards/usuario-autenticado';
import { hashearToken } from '../../../common/utils/hash-token';
import { AuditoriaService } from '../../reportes-automatizaciones/auditoria/auditoria.service';
import { NombreTipoAccion } from '../../reportes-automatizaciones/auditoria/entities/tipo-accion-auditoria.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import { UsuariosService } from '../empleados/usuarios.service';
import type {
  PerfilUsuario,
  RespuestaSesion,
} from './dto/respuesta-sesion.dto';

/** Abre sesiones: emite el token y deja registrada la sesión en el servidor. */
@Injectable()
export class SesionesService {
  private readonly logger = new Logger(SesionesService.name);

  constructor(
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /**
   * `usuario` debe traer su persona y su rol cargados. Con `porGoogle`, la sesión no exige cambiar
   * la contraseña provisoria: el usuario se identificó con su cuenta de Google, no con esa clave.
   */
  async abrirSesion(
    usuario: Usuario,
    ahora: Date = new Date(),
    porGoogle = false,
  ): Promise<RespuestaSesion> {
    const sesionId = randomUUID();
    const payload: PayloadToken = {
      sub: usuario.id,
      rol: usuario.rol.nombre,
      sid: sesionId,
      ...(porGoogle ? { google: true as const } : {}),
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
    await this.auditoria
      .registrarEvento({
        tipo: NombreTipoAccion.InicioSesion,
        entidad: 'Usuario',
        idRegistro: usuario.id,
        usuarioId: usuario.id,
      })
      .catch((error: unknown) =>
        this.logger.error(
          'No se pudo registrar el inicio de sesión en la auditoría.',
          error instanceof Error ? error.stack : undefined,
        ),
      );

    const { exp } = this.jwt.decode<{ exp: number }>(token);
    return {
      token,
      expiraEn: new Date(exp * 1000).toISOString(),
      usuario: await this.armarPerfil(usuario, porGoogle ? false : undefined),
    };
  }

  /** `cambioObligatorio` solo se indica cuando la sesión ya sabe la respuesta (por ejemplo, ingreso con Google). */
  async armarPerfil(
    usuario: Usuario,
    cambioObligatorio?: boolean,
  ): Promise<PerfilUsuario> {
    const { persona } = usuario;
    return {
      id: usuario.id,
      nombre: persona.nombre,
      apellido: persona.apellido,
      email: persona.email,
      telefono: persona.telefono,
      personaId: persona.id,
      rol: usuario.rol.nombre,
      cambioObligatorio:
        cambioObligatorio ??
        (await this.usuarios.debeCambiarContrasena(persona.id)),
    };
  }
}
