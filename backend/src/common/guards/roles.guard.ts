import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_PERMITIDOS } from '../decorators/roles.decorator';
import type { PeticionAutenticada } from '../decorators/usuario-actual.decorator';
import { ErrorDeNegocio } from '../errores/excepciones';
import type { NombreRol } from '../../modules/seguridad-acceso/empleados/entities/rol.entity';

/** Aplica `@Roles(...)`. Corre después de `AutenticacionGuard`. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<
      NombreRol[] | undefined
    >(ROLES_PERMITIDOS, [contexto.getHandler(), contexto.getClass()]);
    if (!permitidos || permitidos.length === 0) return true;

    const { usuario } = contexto
      .switchToHttp()
      .getRequest<PeticionAutenticada>();
    if (usuario && permitidos.includes(usuario.rol)) return true;

    throw new ErrorDeNegocio(
      'No tenés permiso para realizar esta acción.',
      403,
      'SIN_PERMISO',
    );
  }
}
