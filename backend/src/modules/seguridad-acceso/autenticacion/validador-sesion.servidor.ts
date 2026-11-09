import { Injectable } from '@nestjs/common';
import type {
  PayloadToken,
  UsuarioAutenticado,
} from '../../../common/guards/usuario-autenticado';
import { ValidadorSesion } from '../../../common/guards/validador-sesion';
import { hashearToken } from '../../../common/utils/hash-token';
import { EstadoSesion } from '../empleados/entities/sesion.entity';
import { UsuariosService } from '../empleados/usuarios.service';

/**
 * Confirma contra la base de datos que la sesión del token siga activa y que la cuenta
 * esté habilitada. El rol se toma de la cuenta (no del token), así un cambio de rol rige enseguida.
 */
@Injectable()
export class ValidadorSesionServidor extends ValidadorSesion {
  constructor(private readonly usuarios: UsuariosService) {
    super();
  }

  async validar(
    payload: PayloadToken,
    token: string,
  ): Promise<UsuarioAutenticado | null> {
    const sesion = await this.usuarios.buscarSesion(payload.sid);
    if (
      !sesion ||
      sesion.estado !== EstadoSesion.Activa ||
      sesion.usuario.id !== payload.sub ||
      sesion.token !== hashearToken(token) ||
      !sesion.usuario.activo
    ) {
      return null;
    }
    return {
      id: sesion.usuario.id,
      rol: sesion.usuario.rol.nombre,
      sesionId: sesion.id,
      cambioObligatorio:
        !payload.google &&
        (await this.usuarios.debeCambiarContrasena(sesion.usuario.persona.id)),
    };
  }
}
