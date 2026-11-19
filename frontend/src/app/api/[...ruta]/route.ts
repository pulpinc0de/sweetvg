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
/** Lo que el servidor puede devolver como archivo para descargar. */
const TIPOS_DE_ARCHIVO = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

/**
 * Las únicas rutas que reciben archivos (las imágenes de referencia de una solicitud y las de un
 * producto): el resto solo acepta JSON. Además del tipo de contenido se exige un encabezado
 * propio, que un formulario de otro sitio no puede agregar: así nadie puede subir archivos con la
 * sesión del usuario desde afuera.
 */
const RUTAS_DE_SUBIDA = [/^solicitudes\/imagenes$/, /^productos\/[0-9a-f-]{36}\/imagenes$/];
const ENCABEZADO_DE_SUBIDA = "x-requested-with";
const VALOR_DEL_ENCABEZADO_DE_SUBIDA = "fetch";
/** Un poco más que el máximo de una imagen: el backend valida el tamaño exacto. */
const LIMITE_DE_SUBIDA_BYTES = 12 * 1024 * 1024;

const ARCHIVO_DEMASIADO_GRANDE = {
  statusCode: 413,
  codigo: "DATOS_INVALIDOS",
  errores: {},
  erroresGenerales: ["El archivo es demasiado grande. El máximo es de 5 MB."],
};

const SIN_CONEXION = {
  statusCode: 503,
  codigo: "SERVICIO_NO_DISPONIBLE",
  errores: {},
  erroresGenerales: ["No pudimos conectarnos con el servidor. Intentá de nuevo en unos minutos."],
};

const PEDIDO_INVALIDO = {
  statusCode: 400,
  codigo: "DATOS_INVALIDOS",
  errores: {},
  erroresGenerales: ["No pudimos procesar la solicitud. Revisá los datos e intentá de nuevo."],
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
  let cuerpo: string | ArrayBuffer | undefined;
  if (METODOS_CON_CUERPO.has(request.method)) {
    const tipo = request.headers.get("content-type") ?? "";
    const esSubida =
      RUTAS_DE_SUBIDA.some((patron) => patron.test(ruta.join("/"))) && tipo.startsWith("multipart/form-data");
    if (esSubida) {
      const llevaElEncabezado =
        request.headers.get(ENCABEZADO_DE_SUBIDA) === VALOR_DEL_ENCABEZADO_DE_SUBIDA;
      if (!llevaElEncabezado) return respuestaJson(PEDIDO_INVALIDO, 415);
      if (Number(request.headers.get("content-length") ?? 0) > LIMITE_DE_SUBIDA_BYTES) {
        return respuestaJson(ARCHIVO_DEMASIADO_GRANDE, 413);
      }
      // Se reenvía tal cual, con su separador (boundary) de partes.
      encabezados.set("content-type", tipo);
      cuerpo = await request.arrayBuffer();
    } else {
      // Solo JSON: un formulario de otro sitio no puede disparar acciones con la sesión del usuario.
      if (!tipo.includes("application/json")) return respuestaJson(PEDIDO_INVALIDO, 415);
      encabezados.set("content-type", "application/json");
      cuerpo = await request.text();
    }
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

  // Los archivos para descargar (el PDF del cierre de caja, los reportes en PDF o Excel) pasan tal
  // cual, sin tocar.
  const tipoRespuesta = respuesta.headers.get("content-type") ?? "";
  const tipoDeArchivo = TIPOS_DE_ARCHIVO.find((tipo) => tipoRespuesta.startsWith(tipo));
  if (respuesta.ok && tipoDeArchivo) {
    const archivo = new NextResponse(await respuesta.arrayBuffer(), {
      status: respuesta.status,
      headers: { "content-type": tipoDeArchivo, "cache-control": "no-store" },
    });
    const disposicion = respuesta.headers.get("content-disposition");
    if (disposicion) archivo.headers.set("content-disposition", disposicion);
    return archivo;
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
      ? new NextResponse(null, {
          status: respuesta.status === 204 ? 204 : respuesta.status,
        })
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
function debeBorrarLaCookie(ruta: readonly string[], status: number, datos: unknown): boolean {
  if (ruta.join("/") === "auth/cerrar-sesion") return true;
  return (
    status === 401 &&
    typeof datos === "object" &&
    datos !== null &&
    (datos as { codigo?: unknown }).codigo === "SESION_REQUERIDA"
  );
}

export { reenviar as GET, reenviar as POST, reenviar as PATCH, reenviar as PUT, reenviar as DELETE };
