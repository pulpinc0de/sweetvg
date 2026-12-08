export type NombreRol = "Administrador" | "Empleado" | "Cliente";

/** Quién está con la sesión iniciada. Lo calcula y lo informa el backend. */
export interface PerfilUsuario {
  id: string;
  nombre: string;
  apellido: string;
  email: string | null;
  telefono: string | null;
  /** Con este id el Administrador abre su propia ficha de usuario. */
  personaId: string;
  rol: NombreRol;
  /** Todavía tiene la contraseña provisoria: tiene que cambiarla para seguir. */
  cambioObligatorio: boolean;
}

/** El token no llega al navegador: queda en una cookie que ningún script puede leer. */
export interface RespuestaSesion {
  expiraEn: string;
  usuario: PerfilUsuario;
}

export interface RespuestaRegistro {
  /** Si es verdadero, hay que confirmar el correo antes de poder ingresar. */
  verificacionPendiente: boolean;
  sesion?: RespuestaSesion;
  mensaje?: string;
}

export interface RespuestaMensaje {
  mensaje: string;
}

export interface RespuestaRestablecer extends RespuestaMensaje {
  /** Desde dónde se debe volver a iniciar sesión. */
  origen: "panel" | "tienda";
}

export const ROLES_DEL_PANEL: readonly NombreRol[] = ["Administrador", "Empleado"];

export function esDelPanel(rol: NombreRol): boolean {
  return ROLES_DEL_PANEL.includes(rol);
}
