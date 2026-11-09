import { type NextRequest, NextResponse } from "next/server";
import {
  COOKIE_SESION,
  extraerSesion,
  ipDelCliente,
  quitarToken,
  rutaPermitida,
} from "@/lib/sesion-servidor";

/**
 * Proxy hacia el backend. Todas las llamadas de la pantalla pasan por acá (`/api/...`):
 * - Al iniciar sesión, guarda el token en una cookie `httpOnly` y lo saca de la respuesta.
 * - En cada pedido agrega el token de la cookie como `Authorization`.
 * - Al cerrar sesión, o si el backend dice que la sesión terminó, borra la cookie.
 * El backend sigue siendo el único que decide: acá no se valida ni se decide nada de negocio.
 */

const URL_BACKEND = process.env.BACKEND_URL ?? "http://localhost:3000";
const ESPERA_MAXIMA_MS = 15_000;
const METODOS_CON_CUERPO = new Set(["POST", "PATCH", "PUT", "DELETE"]);

const SIN_CONEXION = {
  statusCode: 503,
  codigo: "SERVICIO_NO_DISPONIBLE",
  errores: {},
  erroresGenerales: [
    "No pudimos conectarnos con el servidor. Intentá de nuevo en unos minutos.",
  ],
};

const PEDIDO_INVALIDO = {
  statusCode: 400,
  codigo: "DATOS_INVALIDOS",
  errores: {},
  erroresGenerales: [
    "No pudimos procesar la solicitud. Revisá los datos e intentá de nuevo.",
  ],
};

async function reenviar(
  request: NextRequest,
  { params }: RouteContext<"/api/[...ruta]">,
): Promise<NextResponse> {
  const { ruta } = await params;
  if (!rutaPermitida(ruta)) {
    return respuestaJson(PEDIDO_INVALIDO, 400);
  }

  const destino = new URL(`/api/${ruta.map(encodeURIComponent).join("/")}`, URL_BACKEND);
  destino.search = request.nextUrl.search;

  const encabezados = new Headers({ accept: "application/json" });
  let cuerpo: string | undefined;
  if (METODOS_CON_CUERPO.has(request.method)) {
    // Solo JSON: un formulario de otro sitio no puede disparar acciones con la sesión del usuario.
    if (!request.headers.get("content-type")?.includes("application/json")) {
      return respuestaJson(PEDIDO_INVALIDO, 415);
    }
    encabezados.set("content-type", "application/json");
    cuerpo = await request.text();
  }
  const token = request.cookies.get(COOKIE_SESION)?.value;
  if (token) encabezados.set("authorization", `Bearer ${token}`);
  const ip = ipDelCliente(request.headers);
  if (ip) encabezados.set("x-forwarded-for", ip);

  let respuesta: Response;
  try {
    respuesta = await fetch(destino, {
      method: request.method,
      headers: encabezados,
      body: cuerpo,
      cache: "no-store",
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
  } catch {
    return respuestaJson(SIN_CONEXION, 503);
  }

  const texto = await respuesta.text();
  let datos: unknown;
  try {
    datos = texto ? JSON.parse(texto) : undefined;
  } catch {
    datos = undefined;
  }

  const salida =
    datos === undefined
      ? new NextResponse(null, { status: respuesta.status === 204 ? 204 : respuesta.status })
      : respuestaJson(quitarToken(datos), respuesta.status);

  const sesion = respuesta.ok ? extraerSesion(datos) : null;
  if (sesion) {
    salida.cookies.set({
      name: COOKIE_SESION,
      value: sesion.token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(sesion.expiraEn),
    });
  } else if (debeBorrarLaCookie(ruta, respuesta.status, datos)) {
    salida.cookies.delete(COOKIE_SESION);
  }
  return salida;
}

function respuestaJson(datos: unknown, status: number): NextResponse {
  const respuesta = NextResponse.json(datos, { status });
  respuesta.headers.set("cache-control", "no-store");
  return respuesta;
}

/** Cerrar sesión, o que el backend avise que la sesión ya no sirve, deja al navegador sin cookie. */
function debeBorrarLaCookie(
  ruta: readonly string[],
  status: number,
  datos: unknown,
): boolean {
  if (ruta.join("/") === "auth/cerrar-sesion") return true;
  return (
    status === 401 &&
    typeof datos === "object" &&
    datos !== null &&
    (datos as { codigo?: unknown }).codigo === "SESION_REQUERIDA"
  );
}

export {
  reenviar as GET,
  reenviar as POST,
  reenviar as PATCH,
  reenviar as DELETE,
};
