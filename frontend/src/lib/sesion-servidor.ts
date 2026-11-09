/**
 * Utilidades del proxy hacia el backend. El token de sesión vive solo en una cookie `httpOnly`:
 * el navegador la envía pero ningún script de la página puede leerla.
 */

export const COOKIE_SESION = "sweetvg_sesion";

export interface SesionEmitida {
  token: string;
  /** Momento en que vence el token (ISO 8601). */
  expiraEn: string;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function comoSesion(valor: unknown): SesionEmitida | null {
  if (!esObjeto(valor)) return null;
  const { token, expiraEn } = valor;
  return typeof token === "string" && typeof expiraEn === "string"
    ? { token, expiraEn }
    : null;
}

/**
 * Busca el token que el backend entrega al iniciar sesión: arriba de todo (ingreso, Google,
 * confirmar el correo) o dentro de `sesion` (registro de un cliente nuevo).
 */
export function extraerSesion(cuerpo: unknown): SesionEmitida | null {
  if (!esObjeto(cuerpo)) return null;
  return comoSesion(cuerpo) ?? comoSesion(cuerpo.sesion);
}

/** Copia de la respuesta sin el token, para que nunca llegue al navegador. */
export function quitarToken(cuerpo: unknown): unknown {
  if (!esObjeto(cuerpo)) return cuerpo;
  const copia: Record<string, unknown> = { ...cuerpo };
  delete copia.token;
  if (esObjeto(copia.sesion)) {
    const sesion = { ...copia.sesion };
    delete sesion.token;
    copia.sesion = sesion;
  }
  return copia;
}

/** Dirección del usuario según el servidor que está delante (o `null` si no la informa). */
export function ipDelCliente(encabezados: Headers): string | null {
  const reenviada = encabezados.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || encabezados.get("x-real-ip")?.trim() || null;
}

/** Evita que un camino con `..` o vacío salga de `/api/` en el backend. */
export function rutaPermitida(segmentos: readonly string[]): boolean {
  return (
    segmentos.length > 0 &&
    segmentos.every(
      (segmento) =>
        segmento !== "" &&
        segmento !== "." &&
        segmento !== ".." &&
        !/[\\/]/.test(segmento),
    )
  );
}
