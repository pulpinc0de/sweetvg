import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { SaboresYRellenos } from "./SaboresYRellenos";

const opciones = [
  { id: "s1", tipo: "Sabor", nombre: "Chocolate", activo: true },
  { id: "s2", tipo: "Sabor", nombre: "Limón", activo: false },
  { id: "r1", tipo: "Relleno", nombre: "Dulce de leche", activo: true },
];

afterEach(() => vi.unstubAllGlobals());

describe("SaboresYRellenos", () => {
  it("muestra los sabores y los rellenos, con los desactivados marcados", async () => {
    simularRespuestas({ status: 200, cuerpo: opciones });
    renderConProveedores(<SaboresYRellenos />);

    expect(await screen.findByText("Chocolate")).toBeInTheDocument();
    expect(screen.getByText("Dulce de leche")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reactivar Limón" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desactivar Chocolate" })).toBeInTheDocument();
  });

  it("agrega un sabor nuevo", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: opciones },
      { status: 201, cuerpo: { id: "s3", tipo: "Sabor", nombre: "Red velvet", activo: true } },
      { status: 200, cuerpo: opciones },
    );
    renderConProveedores(<SaboresYRellenos />);

    await userEvent.type(await screen.findByLabelText("Nuevo sabor"), "Red velvet");
    await userEvent.click(
      within(screen.getByLabelText("Nuevo sabor").closest("form")!).getByRole("button", { name: "Agregar" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Sí, agregar" }));

    expect(await screen.findByText("Se agregó Red velvet.")).toBeInTheDocument();
    const [, opcionesDeEnvio] = simulado.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(opcionesDeEnvio.body as string)).toEqual({ tipo: "Sabor", nombre: "Red velvet" });
  });

  it("muestra junto al campo el error del servidor si el nombre ya existe", async () => {
    simularRespuestas(
      { status: 200, cuerpo: opciones },
      errorDelServidor(422, { errores: { nombre: ['Ya existe "Chocolate".'] } }),
    );
    renderConProveedores(<SaboresYRellenos />);

    await userEvent.type(await screen.findByLabelText("Nuevo sabor"), "chocolate");
    await userEvent.click(
      within(screen.getByLabelText("Nuevo sabor").closest("form")!).getByRole("button", { name: "Agregar" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Sí, agregar" }));

    expect(await screen.findByText('Ya existe "Chocolate".')).toBeInTheDocument();
  });
});
