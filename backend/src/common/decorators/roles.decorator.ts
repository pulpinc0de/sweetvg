import { SetMetadata } from '@nestjs/common';
import type { NombreRol } from '../../modules/seguridad-acceso/empleados/entities/rol.entity';

export const ROLES_PERMITIDOS = 'rolesPermitidos';

/** Limita una ruta o un controlador a los roles indicados. Sin este decorador, basta con tener sesión. */
export const Roles = (...roles: NombreRol[]) =>
  SetMetadata(ROLES_PERMITIDOS, roles);
