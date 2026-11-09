import type { EstadoEmpleado } from '../entities/empleado.entity';
import type { NombreRol } from '../entities/rol.entity';

/** Lo que se muestra de cada empleado en el listado. */
export interface EmpleadoResumen {
  /** Identificador del empleado (el mismo de su persona). */
  id: string;
  nombre: string;
  apellido: string;
  email: string | null;
  rol: NombreRol;
  estado: EstadoEmpleado;
}

/**
 * Ficha completa. Las restricciones traen el mensaje listo para mostrar cuando la acción
 * no está permitida (o `null` si lo está): las reglas las decide el servidor.
 */
export interface EmpleadoFicha extends EmpleadoResumen {
  fechaAlta: string;
  fechaBaja: string | null;
  ultimoAcceso: Date | null;
  /** Todavía no cambió la contraseña provisoria. */
  debeCambiarContrasena: boolean;
  restricciones: {
    desactivar: string | null;
    cambiarRol: string | null;
    reactivar: string | null;
  };
}
