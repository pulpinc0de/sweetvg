import { type NextRequest, NextResponse } from "next/server";
import { COOKIE_SESION } from "@/lib/sesion-servidor";

/**
 * Chequeo rápido: quien no tiene cookie de sesión no llega a las pantallas internas.
 * Es solo comodidad (evita mostrar una pantalla vacía): que la sesión sea válida y que el rol
 * alcance lo decide siempre el backend en cada llamada.
 */
const PANTALLAS_PUBLICAS_DEL_PANEL = new Set(["/panel/ingresar"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.cookies.has(COOKIE_SESION)) return NextResponse.next();

  if (pathname.startsWith("/panel")) {
    if (PANTALLAS_PUBLICAS_DEL_PANEL.has(pathname)) return NextResponse.next();
    return NextResponse.redirect(new URL("/panel/ingresar", request.url));
  }

  const destino = new URL("/ingresar", request.url);
  destino.searchParams.set("siguiente", pathname);
  return NextResponse.redirect(destino);
}

export const config = {
  matcher: [
    "/panel/:path*",
    "/cuenta/:path*",
    "/carrito",
    "/mis-pedidos",
    "/compra/:path*",
    "/pedido/:path*",
    "/pedir-torta",
    "/pedir-mesa-dulce",
    "/solicitud/:path*",
  ],
};
