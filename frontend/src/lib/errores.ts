/**
 * Contrato de errores del backend. Toda respuesta de error trae este formato:
 * errores por campo (para mostrarlos junto al input) y errores generales.
 */
export type CodigoError =
  | "DATOS_INVALIDOS"
  | "REGLA_DE_NEGOCIO"
  | "SESION_REQUERIDA"
  | "SIN_PERMISO"
  | "NO_ENCONTRADO"
  | "POSIBLE_DUPLICADO"
  | "DEMASIADOS_INTENTOS"
  | "SERVICIO_NO_DISPONIBLE"
  | "ERROR_INTERNO";

export interface RespuestaError {
  statusCode: number;
  codigo: CodigoError;
  errores: Record<string, string[]>;
  erroresGenerales: string[];
}

export const MENSAJE_SIN_CONEXION =
  "No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.";

export const MENSAJE_ERROR_INESPERADO =
  "Ocurrió un problema. Intentá de nuevo en unos minutos.";

/** Error de una llamada a la API, ya con el formato del contrato. */
export class ErrorDeApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: CodigoError,
    readonly errores: Record<string, string[]>,
    readonly erroresGenerales: string[],
  ) {
    super(erroresGenerales[0] ?? MENSAJE_ERROR_INESPERADO);
    this.name = "ErrorDeApi";
  }

  /** Mensajes para mostrar en un aviso general (nunca queda vacío). */
  get mensajes(): string[] {
    return this.erroresGenerales.length > 0
      ? this.erroresGenerales
      : [MENSAJE_ERROR_INESPERADO];
  }
}

export function esRespuestaError(valor: unknown): valor is RespuestaError {
  if (typeof valor !== "object" || valor === null) return false;
  const candidato = valor as Partial<RespuestaError>;
  return (
    typeof candidato.statusCode === "number" &&
    typeof candidato.codigo === "string" &&
    typeof candidato.errores === "object" &&
    candidato.errores !== null &&
    Array.isArray(candidato.erroresGenerales)
  );
}

export function errorSinConexion(): ErrorDeApi {
  return new ErrorDeApi(0, "SERVICIO_NO_DISPONIBLE", {}, [MENSAJE_SIN_CONEXION]);
}

/** Cualquier cosa que se lance se convierte en un `ErrorDeApi` con mensaje en lenguaje natural. */
export function comoErrorDeApi(error: unknown): ErrorDeApi {
  if (error instanceof ErrorDeApi) return error;
  return new ErrorDeApi(500, "ERROR_INTERNO", {}, [MENSAJE_ERROR_INESPERADO]);
}
