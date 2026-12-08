import { ErrorDeApi, errorSinConexion, esRespuestaError, MENSAJE_ERROR_INESPERADO } from "./errores";

/** El nombre que manda el servidor en `content-disposition`. */
function nombreDelArchivo(disposicion: string | null): string {
  const codificado = /filename\*=UTF-8''([^;]+)/i.exec(disposicion ?? "")?.[1];
  if (codificado) return decodeURIComponent(codificado);
  return /filename="?([^";]+)"?/i.exec(disposicion ?? "")?.[1] ?? "descarga";
}

/** El error del servidor con el contrato de siempre, o uno genérico si no vino así. */
async function errorDeLaDescarga(respuesta: Response): Promise<ErrorDeApi> {
  const datos: unknown = await respuesta.json().catch(() => undefined);
  return esRespuestaError(datos)
    ? new ErrorDeApi(datos.statusCode, datos.codigo, datos.errores, datos.erroresGenerales)
    : new ErrorDeApi(respuesta.status, "ERROR_INTERNO", {}, [MENSAJE_ERROR_INESPERADO]);
}

/** Lee el archivo informando cuánto va (de 0 a 1), si el servidor dijo cuánto pesa. */
async function leer(respuesta: Response, informar: (avance: number) => void): Promise<Blob> {
  const tipo = respuesta.headers.get("content-type") ?? "";
  const total = Number(respuesta.headers.get("content-length") ?? 0);
  if (!total || !respuesta.body) return respuesta.blob();
  const lector = respuesta.body.getReader();
  const partes: BlobPart[] = [];
  let leido = 0;
  for (let parte = await lector.read(); !parte.done; parte = await lector.read()) {
    partes.push(parte.value);
    leido += parte.value.length;
    informar(leido / total);
  }
  return new Blob(partes, { type: tipo });
}

/**
 * Descarga un archivo del sistema (PDF o Excel) y lo guarda con el nombre que indica el servidor.
 * Si falla, lanza un `ErrorDeApi`: así se muestra el motivo en vez de guardar un archivo roto.
 */
export async function descargarArchivo(url: string, informar: (avance: number) => void): Promise<void> {
  let respuesta: Response;
  try {
    respuesta = await fetch(url, { credentials: "same-origin", cache: "no-store" });
  } catch {
    throw errorSinConexion();
  }
  if (!respuesta.ok) throw await errorDeLaDescarga(respuesta);

  const archivo = await leer(respuesta, informar);
  const direccion = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = direccion;
  enlace.download = nombreDelArchivo(respuesta.headers.get("content-disposition"));
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // Se libera después: algunos navegadores empiezan a guardar un instante más tarde.
  setTimeout(() => URL.revokeObjectURL(direccion), 10_000);
}
