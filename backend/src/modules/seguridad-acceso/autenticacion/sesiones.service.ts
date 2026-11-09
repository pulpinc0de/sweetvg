import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import type { PayloadToken } from '../../../common/guards/usuario-autenticado';
import { hashearToken } from '../../../common/utils/hash-token';
import type { Usuario } from '../empleados/entities/usuario.entity';
import { UsuariosService } from '../empleados/usuarios.service';
import type {
  PerfilUsuario,
  RespuestaSesion,
} from './dto/respuesta-sesion.dto';

/** Abre sesiones: emite el token y deja registrada la sesión en el servidor. */
@Injectable()
export class SesionesService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
  ) {}

  /** `usuario` debe traer su persona y su rol cargados. */
  async abrirSesion(
    usuario: Usuario,
    ahora: Date = new Date(),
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

  async armarPerfil(usuario: Usuario): Promise<PerfilUsuario> {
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
}
