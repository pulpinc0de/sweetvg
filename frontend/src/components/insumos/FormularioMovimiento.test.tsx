import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { InsumoFicha } from "@/types/inventario";
import { FormularioMovimiento } from "./FormularioMovimiento";

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

const lote = (cambios: Record<string, unknown>) => ({
  id: "l1",
  fechaIngreso: "2026-11-01T12:00:00Z",
  fechaVencimiento: "2026-12-01",
  cantidadInicial: 5,
  cantidadRestante: 5,
  precioUnitarioCompra: 100,
  proveedor: null,
  situacion: "Vigente",
  diasParaVencer: 18,
  ...cambios,
});

const ficha = (lotes: unknown[]) =>
  ({
    id: "i1",
    nombre: "Harina",
    unidad: { id: "kg", nombre: "Kilogramo", sigla: "kg" },
    esPerecedero: true,
    stockActual: 5,
    stockMinimo: null,
    stockMaximo: null,
    proveedorPrincipal: null,
    activo: true,
    descripcion: null,
    precioVigente: 100,
    lotes,
    restricciones: {},
  }) as unknown as InsumoFicha;

function simularGuardado(respuesta: () => Response) {
  const simulado = vi.fn<(url: string, opciones?: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(respuesta()),
  );
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

describe("FormularioMovimiento", () => {
  it("envía un consumo con la cantidad escrita con coma", async () => {
    const alGuardar = vi.fn();
    const simulado = simularGuardado(() => json(201, { ...ficha([]), avisos: [] }));
    renderConProveedores(
      <FormularioMovimiento ficha={ficha([lote({})])} alGuardar={alGuardar} alCancelar={vi.fn()} />,
    );

    await userEvent.type(screen.getByLabelText(/^Cantidad/), "1,5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar movimiento" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar movimiento" }));

    await vi.waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(JSON.parse(simulado.mock.calls[0][1]!.body as string)).toEqual({
      tipoMovimiento: "EgresoConsumo",
      cantidad: 1.5,
    });
  });

  it("exige el motivo en un ajuste por desperdicio", async () => {
    const simulado = simularGuardado(() => json(201, {}));
    renderConProveedores(
      <FormularioMovimiento ficha={ficha([lote({})])} alGuardar={vi.fn()} alCancelar={vi.fn()} />,
    );

    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de movimiento/), "AjusteDesperdicio");
    await userEvent.type(screen.getByLabelText(/^Cantidad/), "1");
    await userEvent.click(screen.getByRole("button", { name: "Guardar movimiento" }));

    expect(await screen.findByText("Contá el motivo.")).toBeInTheDocument();
    expect(simulado).not.toHaveBeenCalled();
  });

  it("llegando desde Lotes por Vencer, ya trae elegida la baja del lote vencido", async () => {
    const simulado = simularGuardado(() => json(201, { ...ficha([]), avisos: [] }));
    const vencido = lote({
      id: "v1",
      situacion: "Vencido",
      diasParaVencer: -2,
      fechaVencimiento: "2026-11-11",
    });
    renderConProveedores(
      <FormularioMovimiento
        ficha={ficha([vencido])}
        loteInicial="v1"
        alGuardar={vi.fn()}
        alCancelar={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/^Lote vencido/)).toHaveValue("v1");
    expect(screen.queryByLabelText(/^Cantidad/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Guardar movimiento" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar movimiento" }));

    await vi.waitFor(() => expect(simulado).toHaveBeenCalled());
    expect(JSON.parse(simulado.mock.calls[0][1]!.body as string)).toEqual({
      tipoMovimiento: "BajaVencimiento",
      motivo: "Lote vencido",
      loteId: "v1",
    });
  });

  it("sin lotes vencidos, la baja por vencimiento no se puede confirmar", async () => {
    simularGuardado(() => json(201, {}));
    renderConProveedores(
      <FormularioMovimiento ficha={ficha([lote({})])} alGuardar={vi.fn()} alCancelar={vi.fn()} />,
    );

    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de movimiento/), "BajaVencimiento");
    expect(screen.getByText("Este insumo no tiene lotes vencidos con saldo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar movimiento" })).toBeDisabled();
  });
});
