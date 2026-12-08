import { SetMetadata } from '@nestjs/common';

export const PERMITE_CONTRASENA_PROVISORIA = 'permiteContrasenaProvisoria';

/**
 * Deja usar la ruta a quien todavía tiene una contraseña provisoria.
 * Solo se usa en las rutas necesarias para cambiarla y para cerrar sesión.
 */
export const PermiteContrasenaProvisoria = () =>
  SetMetadata(PERMITE_CONTRASENA_PROVISORIA, true);
