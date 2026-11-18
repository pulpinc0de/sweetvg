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
    await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar" }));

    await vi.waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(JSON.parse(fetchSimulado.mock.calls[0][1].body as string)).toEqual({
      nombre: "Rocío",
      apellido: "Benítez",
      telefono: "3751401234",
    });
  });

  it("muestra el resumen antes de registrar y, si vuelve atrás, no registra nada", async () => {
    const fetchSimulado = simularRespuestas();
    renderConProveedores(<FormularioCliente alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await completar();
    await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));

    expect(await screen.findByRole("heading", { name: "¿Registrar el cliente?" })).toBeInTheDocument();
    expect(screen.getByText("Rocío Benítez")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Volver" }));
    expect(screen.queryByRole("heading", { name: "¿Registrar el cliente?" })).not.toBeInTheDocument();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("al editar, el resumen muestra solo lo que cambia", async () => {
    simularRespuestas();
    const ficha = {
      id: "c1",
      nombre: "Rocío",
      apellido: "Benítez",
      telefono: "3751401234",
      email: null,
      notaInterna: null,
      restricciones: { cambiarEmail: null },
    } as unknown as Parameters<typeof FormularioCliente>[0]["ficha"];
    renderConProveedores(<FormularioCliente ficha={ficha} alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await userEvent.clear(screen.getByLabelText(/^Teléfono/));
    await userEvent.type(screen.getByLabelText(/^Teléfono/), "3751409999");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("heading", { name: "¿Guardar los cambios del cliente?" })).toBeInTheDocument();
    expect(screen.getByText("3751409999")).toBeInTheDocument();
    expect(screen.queryByText("Apellido", { selector: "dt" })).not.toBeInTheDocument();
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
    await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar" }));

    expect(await screen.findByText("Ese número de teléfono ya pertenece a otro cliente.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Teléfono/)).toHaveAttribute("aria-invalid", "true");
  });

  describe("si ya hay un cliente con el mismo nombre", () => {
    const AVISO =
      "Ya hay un cliente registrado con ese nombre y apellido. Revisá si es la misma persona antes de registrarlo.";
    const existente = {
      id: "c9",
      nombre: "Rocío",
      apellido: "Benítez",
      telefono: "3751409999",
      email: null,
      estado: "Activo",
      notaInterna: null,
      fechaRegistro: "2026-03-02",
      canalAlta: "Presencial",
      fechaUltimaCompra: "2026-10-20",
      tieneCuentaOnline: false,
      restricciones: { modificar: null, cambiarEmail: null, darDeBaja: null, reactivar: null },
    };
    const duplicado = errorDelServidor(409, { codigo: "POSIBLE_DUPLICADO", erroresGenerales: [AVISO] });

    it("muestra las coincidencias y permite elegir el cliente que ya existía", async () => {
      const alGuardar = vi.fn();
      const alElegirExistente = vi.fn();
      const fetchSimulado = simularRespuestas(duplicado, { status: 200, cuerpo: [existente] });
      renderConProveedores(
        <FormularioCliente alGuardar={alGuardar} alElegirExistente={alElegirExistente} alCancelar={vi.fn()} />,
      );

      await completar();
      await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));
      await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar" }));

      expect(await screen.findByText(AVISO)).toBeInTheDocument();
      expect(screen.getByText("Teléfono: 3751409999")).toBeInTheDocument();
      expect(String(fetchSimulado.mock.calls[1][0])).toContain(
        "clientes/coincidencias?nombre=Roc%C3%ADo&apellido=Ben%C3%ADtez",
      );
      await userEvent.click(screen.getByRole("button", { name: /^Es Rocío Benítez/ }));
      expect(alElegirExistente).toHaveBeenCalledWith(existente);
      expect(alGuardar).not.toHaveBeenCalled();
    });

    it("si es otra persona, registra con la confirmación", async () => {
      const alGuardar = vi.fn();
      const fetchSimulado = simularRespuestas(
        duplicado,
        { status: 200, cuerpo: [existente] },
        { status: 201, cuerpo: { id: "c10" } },
      );
      renderConProveedores(<FormularioCliente alGuardar={alGuardar} alCancelar={vi.fn()} />);

      await completar();
      await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));
      await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar" }));
      await userEvent.click(await screen.findByRole("button", { name: "Es otra persona, registrar igual" }));

      await vi.waitFor(() => expect(alGuardar).toHaveBeenCalled());
      expect(JSON.parse(fetchSimulado.mock.calls[2][1].body as string)).toEqual({
        nombre: "Rocío",
        apellido: "Benítez",
        telefono: "3751401234",
        confirmarHomonimo: true,
      });
    });

    it("un cliente dado de baja no se puede elegir: se explica cómo reactivarlo", async () => {
      simularRespuestas(duplicado, { status: 200, cuerpo: [{ ...existente, estado: "Inactivo" }] });
      renderConProveedores(<FormularioCliente alGuardar={vi.fn()} alCancelar={vi.fn()} />);

      await completar();
      await userEvent.click(screen.getByRole("button", { name: "Registrar cliente" }));
      await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar" }));

      expect(await screen.findByText("Dado de baja")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Es Rocío Benítez/ })).not.toBeInTheDocument();
      expect(screen.getByText(/el Administrador puede reactivarlo/)).toBeInTheDocument();
    });
  });
});
