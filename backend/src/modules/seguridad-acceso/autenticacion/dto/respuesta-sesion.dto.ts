import type { NombreRol } from '../../empleados/entities/rol.entity';

export interface PerfilUsuario {
  id: string;
  nombre: string;
  apellido: string;
  email: string | null;
  telefono: string | null;
  /** La persona de la cuenta: el Administrador la usa para abrir su propia ficha. */
  personaId: string;
  rol: NombreRol;
  /** Si es verdadero, el frontend lleva al usuario a cambiar su contraseña provisoria. */
  cambioObligatorio: boolean;
}

export interface RespuestaSesion {
  token: string;
  /** Momento en que vence el token (ISO 8601). */
  expiraEn: string;
  usuario: PerfilUsuario;
}
