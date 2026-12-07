import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AgregarAlCarrito } from "./AgregarAlCarrito";

const carritoConUnaTorta = {
  items: [],
  cantidadTotal: 1,
  total: 3200,
};

function dibujar(disponible = true) {
  renderConProveedores(
    <AgregarAlCarrito modalidadId="m1" etiqueta="Chocotorta, Porción" disponible={disponible} />,
  );
}

const boton = () => screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AgregarAlCarrito", () => {
  it("un solo toque suma una unidad de la presentación y avisa solo a los lectores de pantalla", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: carritoConUnaTorta });
    dibujar();

    await userEvent.click(boton());

    const aviso = await screen.findByRole("status");
    expect(aviso).toHaveTextContent("Producto agregado al carrito.");
    // No se ve en la card: el aviso es solo para lectores de pantalla.
    expect(aviso).toHaveClass("sr-only");
    const [ruta, opciones] = simulado.mock.calls[0];
    expect(ruta).toBe("/api/carrito/items");
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(opciones.body)).toEqual({ modalidadId: "m1", cantidad: 1 });
  });

  it("muestra el error del servidor (por ejemplo, sin stock)", async () => {
    simularRespuestas(
      errorDelServidor(422, {
        errores: { cantidad: ["Sin stock disponible. Todavía podés agregar 1 más."] },
      }),
    );
    dibujar();

    await userEvent.click(boton());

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

    await userEvent.click(boton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Este producto ya no está disponible.");
  });

  it("sin stock el botón queda deshabilitado", () => {
    dibujar(false);

    expect(boton()).toBeDisabled();
  });
});
