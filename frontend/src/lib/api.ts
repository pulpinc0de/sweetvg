import {
  ErrorDeApi,
  errorSinConexion,
  esRespuestaError,
  MENSAJE_ERROR_INESPERADO,
} from "./errores";

type Metodo = "GET" | "POST" | "PATCH" | "DELETE";

interface Opciones {
  metodo?: Metodo;
  cuerpo?: unknown;
  signal?: AbortSignal;
}

/**
 * Llama a la API del backend a través del proxy de este mismo sitio (`/api/...`).
 * El token de sesión nunca pasa por acá: viaja en una cookie que el navegador no puede leer.
 * Si falla, lanza un `ErrorDeApi` con el formato del contrato de errores.
 */
export async function api<T = void>(
  ruta: string,
  { metodo = "GET", cuerpo, signal }: Opciones = {},
): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api/${ruta}`, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { "content-type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    // Una consulta cancelada a propósito no es un error de conexión.
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw errorSinConexion();
  }

  const datos = await leerJson(respuesta);
  if (!respuesta.ok) {
    if (esRespuestaError(datos)) {
      throw new ErrorDeApi(
        datos.statusCode,
        datos.codigo,
        datos.errores,
        datos.erroresGenerales,
      );
    }
    throw new ErrorDeApi(respuesta.status, "ERROR_INTERNO", {}, [
      MENSAJE_ERROR_INESPERADO,
    ]);
  }
  return datos as T;
}

async function leerJson(respuesta: Response): Promise<unknown> {
  if (respuesta.status === 204) return undefined;
  try {
    return await respuesta.json();
  } catch {
    return undefined;
  }
}
