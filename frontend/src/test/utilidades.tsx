import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";

/** Dibuja un componente con lo mismo que le da la aplicación: un cliente de consultas propio. */
export function renderConProveedores(elemento: ReactElement) {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  // El cliente se devuelve para poder simular que los datos cambian mientras la pantalla está abierta.
  return { cliente, ...render(<QueryClientProvider client={cliente}>{elemento}</QueryClientProvider>) };
}

/** Simula una respuesta del proxy: `cuerpo` undefined equivale a "sin contenido". */
export function simularRespuestas(...respuestas: { status: number; cuerpo?: unknown }[]) {
  const simulado = vi.fn();
  for (const { status, cuerpo } of respuestas) {
    simulado.mockResolvedValueOnce(
      cuerpo === undefined
        ? new Response(null, { status })
        : new Response(JSON.stringify(cuerpo), {
            status,
            headers: { "content-type": "application/json" },
          }),
    );
  }
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

/**
 * Simula que el navegador restaura la página desde su memoria al tocar "atrás" (por ejemplo, al
 * volver de MercadoPago sin pagar): la página no se vuelve a cargar, solo se muestra de nuevo.
 */
export function volverConAtras() {
  const evento = new Event("pageshow");
  Object.defineProperty(evento, "persisted", { value: true });
  act(() => {
    window.dispatchEvent(evento);
  });
}

export function errorDelServidor(
  statusCode: number,
  contenido: { errores?: Record<string, string[]>; erroresGenerales?: string[]; codigo?: string },
) {
  return {
    status: statusCode,
    cuerpo: {
      statusCode,
      codigo: contenido.codigo ?? "DATOS_INVALIDOS",
      errores: contenido.errores ?? {},
      erroresGenerales: contenido.erroresGenerales ?? [],
    },
  };
}

const respuestaJson = (status: number, cuerpo: unknown) =>
  cuerpo === undefined
    ? new Response(null, { status: status === 200 ? 204 : status })
    : new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

/** Una respuesta de error para usar en `simularApi`. */
export function falla(statusCode: number, contenido: Parameters<typeof errorDelServidor>[1] = {}) {
  return respuestaJson(statusCode, errorDelServidor(statusCode, contenido).cuerpo);
}

/**
 * Responde según el método y la ruta pedida ("GET clientes/c1"), sin la parte de los filtros, para no
 * depender del orden en que la pantalla consulta. Cada valor es el cuerpo de la respuesta, una
 * `falla(...)`, una promesa (para dejar algo "cargando") o una función que arma cualquiera de esos.
 */
export function simularApi(rutas: Record<string, unknown>) {
  const simulado = vi.fn(async (url: string, opciones: RequestInit = {}) => {
    const clave = `${opciones.method ?? "GET"} ${url.replace(/^\/api\//, "").split("?")[0]}`;
    if (!(clave in rutas)) throw new Error(`Sin respuesta simulada para ${clave}`);
    const valor = rutas[clave];
    const resuelto: unknown = await (typeof valor === "function" ? valor(url, opciones) : valor);
    return resuelto instanceof Response ? resuelto.clone() : respuestaJson(200, resuelto);
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

/** Lo que se envió en el último pedido a esa ruta. */
export function cuerpoEnviado(simulado: ReturnType<typeof simularApi>, clave: string): unknown {
  const [metodo, ruta] = clave.split(" ");
  const llamada = simulado.mock.calls.findLast(
    ([url, opciones]) => (opciones?.method ?? "GET") === metodo && url.split("?")[0] === `/api/${ruta}`,
  );
  return llamada ? JSON.parse(String(llamada[1]?.body)) : undefined;
}

/** Algo que nunca llega: deja la pantalla en su estado de carga. */
export const sinResponder = () => new Promise<never>(() => {});
