import type { NombreRol } from "./auth";

export type EstadoEmpleado = "Activo" | "Inactivo";
export type RolDelPanel = Exclude<NombreRol, "Cliente">;

export interface EmpleadoResumen {
  id: string;
  nombre: string;
  apellido: string;
  email: string | null;
  rol: NombreRol;
  estado: EstadoEmpleado;
}

/**
 * Las restricciones traen el mensaje listo para mostrar cuando una acción no está permitida,
 * o `null` si lo está: las reglas las decide siempre el servidor.
 */
export interface EmpleadoFicha extends EmpleadoResumen {
  /** Fecha `AAAA-MM-DD`. */
  fechaAlta: string;
  fechaBaja: string | null;
  ultimoAcceso: string | null;
  debeCambiarContrasena: boolean;
  restricciones: {
    desactivar: string | null;
    cambiarRol: string | null;
    reactivar: string | null;
  };
}

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  limite: number;
}

export interface FiltrosEmpleados {
  busqueda: string;
  estado: "" | EstadoEmpleado;
  pagina: number;
}

export interface DatosNuevoEmpleado {
  nombre: string;
  apellido: string;
  email: string;
  rol: RolDelPanel;
  contrasenaProvisoria: string;
}

export interface CambiosDeEmpleado {
  nombre?: string;
  apellido?: string;
  email?: string;
  rol?: RolDelPanel;
  restablecerContrasena?: boolean;
}
