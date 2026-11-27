import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";

/** Dibuja un componente con lo mismo que le da la aplicación: un cliente de consultas propio. */
export function renderConProveedores(elemento: ReactElement) {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={cliente}>{elemento}</QueryClientProvider>);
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
