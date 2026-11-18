import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { Categorias } from "./Categorias";

afterEach(() => vi.unstubAllGlobals());

const tortas = { id: "c1", nombre: "Tortas", descripcion: null, cantidadProductos: 3 };

describe("Categorias", () => {
  it("crea una categoría después de confirmar el resumen", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: [tortas] },
      { status: 201, cuerpo: { id: "c2", nombre: "Tartas", descripcion: "Frutales", cantidadProductos: 0 } },
      { status: 200, cuerpo: [tortas] },
    );
    renderConProveedores(<Categorias />);
    expect(await screen.findByText("Tortas")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Nueva categoría" }));
    await userEvent.type(screen.getByLabelText(/Nombre/), "  Tartas ");
    await userEvent.type(screen.getByLabelText(/Descripción/), "Frutales");
    await userEvent.click(screen.getByRole("button", { name: "Crear categoría" }));

    expect(await screen.findByRole("heading", { name: "¿Crear la categoría?" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Sí, crear categoría" }));

    expect(await screen.findByText("Se creó la categoría «Tartas».")).toBeInTheDocument();
    const [, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(opciones.body as string)).toEqual({ nombre: "Tartas", descripcion: "Frutales" });
  });

  it("vuelve al formulario y muestra junto al campo lo que rechaza el servidor", async () => {
    simularRespuestas(
      { status: 200, cuerpo: [tortas] },
      errorDelServidor(422, { errores: { nombre: ['Ya existe una categoría con ese nombre: "Tortas".'] } }),
    );
    renderConProveedores(<Categorias />);
    await screen.findByText("Tortas");

    await userEvent.click(screen.getByRole("button", { name: "Nueva categoría" }));
    await userEvent.type(screen.getByLabelText(/Nombre/), "TORTAS");
    await userEvent.click(screen.getByRole("button", { name: "Crear categoría" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, crear categoría" }));

    expect(await screen.findByText('Ya existe una categoría con ese nombre: "Tortas".')).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre/)).toHaveValue("TORTAS");
  });

  it("no pide confirmación si falta el nombre o no hay cambios", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: [tortas] });
    renderConProveedores(<Categorias />);
    await screen.findByText("Tortas");

    await userEvent.click(screen.getByRole("button", { name: "Modificar Tortas" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByText("No hay cambios para guardar.")).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/Nombre/));
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    expect(screen.getByText("Escribí el nombre de la categoría.")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(1);
  });

  it("muestra lo que cambia antes de guardar la modificación", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: [tortas] },
      { status: 200, cuerpo: { ...tortas, nombre: "Tortas clásicas" } },
      { status: 200, cuerpo: [{ ...tortas, nombre: "Tortas clásicas" }] },
    );
    renderConProveedores(<Categorias />);
    await screen.findByText("Tortas");

    await userEvent.click(screen.getByRole("button", { name: "Modificar Tortas" }));
    await userEvent.type(screen.getByLabelText(/Nombre/), " clásicas");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("heading", { name: "¿Guardar los cambios?" })).toBeInTheDocument();
    expect(screen.getByText(/Los 3 productos de esta categoría/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByText("Se guardaron los cambios de «Tortas clásicas».")).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toContain("productos/categorias/c1");
    expect(opciones.method).toBe("PATCH");
  });
});
