import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { format } from "date-fns";
import { es } from "date-fns/locale";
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

type Etiqueta = string | RegExp;

/** Elige una fecha (`AAAA-MM-DD`) en un `CampoFechaHora`, como lo hace una persona: abre, elige año, mes y día. */
export async function elegirFecha(etiqueta: Etiqueta, fecha: string) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  await userEvent.click(screen.getByLabelText(etiqueta));
  const calendario = await screen.findByRole("dialog");
  await userEvent.selectOptions(within(calendario).getByRole("combobox", { name: "Elegir el año" }), String(anio));
  await userEvent.selectOptions(within(calendario).getByRole("combobox", { name: "Elegir el mes" }), String(mes - 1));
  const nombre = format(new Date(anio, mes - 1, dia), "d 'de' MMMM 'de' yyyy", { locale: es });
  await userEvent.click(within(calendario).getByRole("button", { name: (accesible) => accesible.includes(` ${nombre}`) }));
}

/** Elige una hora (`HH:mm`, minutos de 5 en 5) en un `CampoFechaHora` de hora y lo cierra con "Listo". */
export async function elegirHora(etiqueta: Etiqueta, hora: string) {
  const [horas, minutos] = hora.split(":");
  await userEvent.click(screen.getByLabelText(etiqueta));
  const selector = await screen.findByRole("dialog");
  await userEvent.click(within(within(selector).getByRole("group", { name: "Horas" })).getByRole("button", { name: horas }));
  await userEvent.click(within(within(selector).getByRole("group", { name: "Minutos" })).getByRole("button", { name: minutos }));
  await userEvent.click(within(selector).getByRole("button", { name: "Listo" }));
}

/** Deja vacío un `CampoFechaHora` opcional con su botón "Borrar". */
export async function borrarFecha(etiqueta: Etiqueta) {
  await userEvent.click(screen.getByLabelText(etiqueta));
  const selector = await screen.findByRole("dialog");
  await userEvent.click(within(selector).getByRole("button", { name: "Borrar" }));
}

/**
 * Elige el día y la hora de retiro (`AAAA-MM-DD` y `HH:mm`) en un `CampoRetiro`, como lo hace una
 * persona: abre el selector, pasa de mes si hace falta, toca el día, la hora y los minutos, y lo cierra.
 */
export async function elegirRetiro(fecha: string, hora: string, etiqueta: Etiqueta = "Día y hora de retiro") {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const [horas, minutos] = hora.split(":");
  await userEvent.click(await screen.findByLabelText(etiqueta));
  const selector = await screen.findByRole("dialog");
  const nombre = format(new Date(anio, mes - 1, dia), "d 'de' MMMM 'de' yyyy", { locale: es });
  const botonDelDia = () => within(selector).queryByRole("button", { name: (accesible) => accesible.includes(` ${nombre}`) });
  for (let intento = 0; intento < 12 && !botonDelDia(); intento++) {
    await userEvent.click(within(selector).getByRole("button", { name: "Ir al mes siguiente" }));
  }
  await userEvent.click(botonDelDia()!);
  await userEvent.click(within(selector).getByRole("button", { name: (accesible) => accesible.startsWith(`${horas} horas`) }));
  await userEvent.click(within(selector).getByRole("button", { name: (accesible) => accesible.startsWith(`${minutos} minutos`) }));
  await userEvent.click(within(selector).getByRole("button", { name: "Listo" }));
}
