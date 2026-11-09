import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import type { NombreRol } from '../empleados/entities/rol.entity';
import type { Usuario } from '../empleados/entities/usuario.entity';
import type { UsuariosService } from '../empleados/usuarios.service';

/**
 * Reglas de acceso comunes a todas las formas de ingresar (contraseña, Google).
 */

/** Desde qué pantalla se intenta ingresar: el panel interno o la tienda online. */
export type Superficie = 'panel' | 'tienda';

const ROLES_POR_SUPERFICIE: Record<Superficie, NombreRol[]> = {
  panel: ['Administrador', 'Empleado'],
  tienda: ['Cliente'],
};

/** Un cliente no entra al panel ni un empleado a la tienda. */
export function puedeIngresarPor(
  superficie: Superficie,
  rol: NombreRol,
): boolean {
  return ROLES_POR_SUPERFICIE[superficie].includes(rol);
}

export function credencialesIncorrectas(): ErrorDeNegocio {
  return new ErrorDeNegocio('Correo o contraseña incorrectos.', 401);
}

export function cuentaBloqueada(
  bloqueadoHasta: Date,
  ahora: Date,
): ErrorDeNegocio {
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

export function cuentaSuspendida(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'Tu acceso está suspendido. Comunicate con la pastelería.',
    403,
    'SIN_PERMISO',
  );
}

export function correoSinConfirmar(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'Todavía tenés que confirmar tu correo. Revisá tu bandeja de entrada y abrí el enlace que te enviamos.',
    403,
    'SIN_PERMISO',
  );
}

/** Error para una cuenta inactiva: o espera la confirmación del correo o está suspendida. */
export async function errorDeCuentaInactiva(
  usuarios: Pick<UsuariosService, 'estaPendienteDeVerificacion'>,
  usuario: Usuario,
): Promise<ErrorDeNegocio> {
  return (await usuarios.estaPendienteDeVerificacion(usuario.id))
    ? correoSinConfirmar()
    : cuentaSuspendida();
}
