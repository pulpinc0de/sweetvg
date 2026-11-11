import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AgregarAlCarrito } from "./AgregarAlCarrito";

const carritoConUnaTorta = {
  items: [],
  cantidadTotal: 3,
  total: 9600,
};

function dibujar(disponible = true) {
  renderConProveedores(
    <AgregarAlCarrito modalidadId="m1" etiqueta="Chocotorta, Porción" disponible={disponible} />,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("AgregarAlCarrito", () => {
  it("arranca en cero y no deja agregar hasta elegir una cantidad", async () => {
    dibujar();

    expect(screen.getByRole("textbox")).toHaveValue("0");
    expect(screen.getByRole("button", { name: /Descontar/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: /Agregar una unidad/ }));

    expect(screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" })).toBeEnabled();
  });

  it("envía la presentación y la cantidad elegida, y confirma con acceso al carrito", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: carritoConUnaTorta });
    dibujar();

    await userEvent.click(screen.getByRole("button", { name: /Agregar una unidad/ }));
    await userEvent.click(screen.getByRole("button", { name: /Agregar una unidad/ }));
    await userEvent.click(screen.getByRole("button", { name: /Agregar una unidad/ }));
    await userEvent.click(screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" }));

    const estado = await screen.findByRole("status");
    expect(estado).toHaveTextContent("Producto agregado al carrito.");
    expect(screen.getByRole("link", { name: "Ver carrito" })).toHaveAttribute("href", "/carrito");

    const [ruta, opciones] = simulado.mock.calls[0];
    expect(ruta).toBe("/api/carrito/items");
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(opciones.body)).toEqual({ modalidadId: "m1", cantidad: 3 });
    // Ya está en el carrito: el selector vuelve a cero.
    expect(screen.getByRole("textbox")).toHaveValue("0");
  });

  it("muestra el error del servidor junto a la cantidad (por ejemplo, sin stock)", async () => {
    simularRespuestas(
      errorDelServidor(422, {
        errores: { cantidad: ["Sin stock disponible. Todavía podés agregar 1 más."] },
      }),
    );
    dibujar();

    await userEvent.click(screen.getByRole("button", { name: /Agregar una unidad/ }));
    await userEvent.click(screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sin stock disponible. Todavía podés agregar 1 más.",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("muestra un error general si el producto ya no está disponible", async () => {
    simularRespuestas(
      errorDelServidor(409, { erroresGenerales: ["Este producto ya no está disponible."] }),
    );
    dibujar();

    await userEvent.click(screen.getByRole("button", { name: /Agregar una unidad/ }));
    await userEvent.click(screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Este producto ya no está disponible.");
  });

  it("sin stock el botón y la cantidad quedan deshabilitados", () => {
    dibujar(false);

    expect(screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" })).toBeDisabled();
    expect(screen.getByRole("textbox")).toBeDisabled();
  });
});
