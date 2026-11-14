/**
 * Contrato de errores de la API. Toda respuesta de error tiene este formato.
 *
 * - `codigo`: identifica el tipo de error para que el frontend decida qué hacer
 *   (por ejemplo, ir al inicio de sesión). Nunca se decide por el texto.
 * - `errores`: mensajes por campo, para mostrar junto al input.
 *   La clave es el nombre del campo (`email`) o una ruta con puntos (`pisos.0.pesoKg`).
 * - `erroresGenerales`: mensajes que no pertenecen a ningún campo.
 */
export interface RespuestaError {
  statusCode: number;
  codigo: CodigoError;
  errores: Record<string, string[]>;
  erroresGenerales: string[];
}

export type CodigoError =
  | 'DATOS_INVALIDOS'
  | 'REGLA_DE_NEGOCIO'
  | 'SESION_REQUERIDA'
  | 'SIN_PERMISO'
  | 'NO_ENCONTRADO'
  /** Ya hay un cliente con el mismo nombre y apellido: hay que confirmar que es otra persona. */
  | 'POSIBLE_DUPLICADO'
  | 'DEMASIADOS_INTENTOS'
  | 'SERVICIO_NO_DISPONIBLE'
  | 'ERROR_INTERNO';

export const MENSAJE_ERROR_INTERNO =
  'Ocurrió un problema de nuestro lado. Intentá de nuevo en unos minutos.';
