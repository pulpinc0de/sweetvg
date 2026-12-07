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

const abrir = vi.hoisted(() => vi.fn());
vi.mock("@/components/carrito/CarritoLateral", () => ({
  useCarritoLateral: () => ({ abierto: false, abrir, cerrar: vi.fn() }),
}));

function dibujar(disponible = true) {
  renderConProveedores(
    <AgregarAlCarrito modalidadId="m1" etiqueta="Chocotorta, Porción" disponible={disponible} />,
  );
}

const boton = () => screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" });

afterEach(() => {
  vi.unstubAllGlobals();
  abrir.mockClear();
});

describe("AgregarAlCarrito", () => {
  it("un solo toque suma una unidad de la presentación y confirma con acceso al carrito", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: carritoConUnaTorta });
    dibujar();

    await userEvent.click(boton());

    expect(await screen.findByRole("status")).toHaveTextContent("Producto agregado al carrito.");
    const [ruta, opciones] = simulado.mock.calls[0];
    expect(ruta).toBe("/api/carrito/items");
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(opciones.body)).toEqual({ modalidadId: "m1", cantidad: 1 });

    await userEvent.click(screen.getByRole("button", { name: "Ver carrito" }));
    expect(abrir).toHaveBeenCalled();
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
