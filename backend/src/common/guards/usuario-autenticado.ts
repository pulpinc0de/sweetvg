import type { NombreRol } from '../../modules/seguridad-acceso/empleados/entities/rol.entity';

/** Contenido firmado dentro del JWT. */
export interface PayloadToken {
  /** Id del usuario. */
  sub: string;
  rol: NombreRol;
  /** Id de la sesión en el servidor: permite cerrarla o revocarla. */
  sid: string;
  /** Si es verdadero, el token solo sirve para cambiar la contraseña provisoria. */
  cambioObligatorio?: boolean;
}

/** Usuario que hace la petición, ya verificado contra el servidor. */
export interface UsuarioAutenticado {
  id: string;
  rol: NombreRol;
  sesionId: string;
  /** Tiene que cambiar la contraseña provisoria antes de usar el resto del sistema. */
  cambioObligatorio: boolean;
}
