import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BotonDescarga } from "./BotonDescarga";

const URL_DEL_ARCHIVO = "/api/reportes/ventas/pdf";

function dibujar(respuesta: () => Promise<Response>) {
  const pedido = vi.fn(respuesta);
  vi.stubGlobal("fetch", pedido);
  render(<BotonDescarga href={URL_DEL_ARCHIVO}>Descargar PDF</BotonDescarga>);
  return pedido;
}

/** Los nombres con los que se guardó cada archivo. */
function espiarGuardados() {
  const nombres: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    if (this.href.startsWith("blob:")) nombres.push(this.download);
  });
  URL.createObjectURL = vi.fn(() => "blob:archivo");
  URL.revokeObjectURL = vi.fn();
  return nombres;
}

const boton = () => screen.getByRole("link", { name: "Descargar PDF" });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("BotonDescarga", () => {
  it("es un enlace al archivo", () => {
    dibujar(async () => new Response("pdf"));

    expect(boton()).toHaveAttribute("href", URL_DEL_ARCHIVO);
  });

  it("guarda el archivo con el nombre que indica el servidor y avisa que terminó", async () => {
    const guardados = espiarGuardados();
    const pedido = dibujar(
      async () =>
        new Response("contenido", {
          headers: { "content-length": "9", "content-disposition": 'attachment; filename="ventas.pdf"' },
        }),
    );

    await userEvent.click(boton());

    await waitFor(() => expect(guardados).toEqual(["ventas.pdf"]));
    expect(pedido).toHaveBeenCalledWith(URL_DEL_ARCHIVO, expect.anything());
    expect(await screen.findByRole("link", { name: "Descargado" })).toBeInTheDocument();
  });

  it("también funciona si el servidor no dice cuánto pesa, y entiende nombres con tildes", async () => {
    const guardados = espiarGuardados();
    dibujar(
      async () =>
        new Response("contenido", { headers: { "content-disposition": "attachment; filename*=UTF-8''campa%C3%B1a.pdf" } }),
    );

    await userEvent.click(boton());

    await waitFor(() => expect(guardados).toEqual(["campaña.pdf"]));
  });

  it("si el servidor rechaza, muestra su mensaje y no guarda nada", async () => {
    const guardados = espiarGuardados();
    dibujar(
      async () =>
        new Response(
          JSON.stringify({
            statusCode: 403,
            codigo: "SIN_PERMISO",
            errores: {},
            erroresGenerales: ["No tenés permiso para realizar esta acción."],
          }),
          { status: 403, headers: { "content-type": "application/json" } },
        ),
    );

    await userEvent.click(boton());

    expect(await screen.findByRole("alert")).toHaveTextContent("No tenés permiso para realizar esta acción.");
    expect(guardados).toEqual([]);
    expect(boton()).toBeInTheDocument();
  });

  it("sin conexión lo explica", async () => {
    dibujar(() => Promise.reject(new TypeError("sin red")));

    await userEvent.click(boton());

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
