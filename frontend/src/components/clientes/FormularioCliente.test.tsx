import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { FormularioCliente } from "./FormularioCliente";

afterEach(() => vi.unstubAllGlobals());

async function completar() {
  await userEvent.type(screen.getByLabelText(/^Nombre/), "Rocío");
  await userEvent.type(screen.getByLabelText(/^Apellido/), "Benítez");
  await userEvent.type(screen.getByLabelText(/^Teléfono/), "3751401234");
}

describe("FormularioCliente", () => {
  it("exige el teléfono antes de enviar", async () => {
    const fetchSimulado = simularRespuestas();
    renderConProveedores(<FormularioCliente alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/^Nombre/), "Rocío");
    await userEvent.type(screen.getByLabelText(/^Apellido/), "Benítez");
    await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));

    expect(await screen.findByText("Ingresá el teléfono.")).toBeInTheDocument();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("no envía lo opcional vacío y avisa al terminar", async () => {
    const alGuardar = vi.fn();
    const fetchSimulado = simularRespuestas({ status: 201, cuerpo: { id: "c1" } });
    renderConProveedores(<FormularioCliente alGuardar={alGuardar} alCancelar={vi.fn()} />);

    await completar();
    await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));

    await vi.waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(JSON.parse(fetchSimulado.mock.calls[0][1].body as string)).toEqual({
      nombre: "Rocío",
      apellido: "Benítez",
      telefono: "3751401234",
    });
  });

  it("muestra junto al campo el teléfono repetido que rechaza el servidor", async () => {
    simularRespuestas(
      errorDelServidor(409, {
        codigo: "REGLA_DE_NEGOCIO",
        errores: { telefono: ["Ese número de teléfono ya pertenece a otro cliente."] },
      }),
    );
    renderConProveedores(<FormularioCliente alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await completar();
    await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));

    expect(await screen.findByText("Ese número de teléfono ya pertenece a otro cliente.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Teléfono/)).toHaveAttribute("aria-invalid", "true");
  });
});
