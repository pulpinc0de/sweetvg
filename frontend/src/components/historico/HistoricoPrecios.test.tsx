import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { HistoricoInsumo, HistoricoPresentacion } from "@/types/historico";
import { HistoricoPrecios } from "./HistoricoPrecios";

let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => parametros }));

const presentacion: HistoricoPresentacion = {
  presentacion: { id: "m1", nombre: "Chocotorta — Porción", producto: "Chocotorta" },
  periodo: { desde: "2025-11-15", hasta: "2026-11-14" },
  hayRegistros: true,
  huboCambios: true,
  vigente: {
    costoTotal: 1300,
    precioVenta: 3400,
    margen: 161.5,
    fechaDesde: "2026-06-01T15:00:00.000Z",
    fechaHasta: null,
    motivo: "ActualizacionPorcentual",
    motivoEtiqueta: "Actualización porcentual",
    usuario: "Vanesa Gamón",
  },
  variacionPrecio: { inicial: 3200, final: 3400, diferencia: 200, porcentaje: 6.3 },
  variacionCosto: { inicial: 1200, final: 1300, diferencia: 100, porcentaje: 8.3 },
  registros: [
    {
      costoTotal: 1300,
      precioVenta: 3400,
      margen: 161.5,
      fechaDesde: "2026-06-01T15:00:00.000Z",
      fechaHasta: null,
      motivo: "ActualizacionPorcentual",
      motivoEtiqueta: "Actualización porcentual",
      usuario: "Vanesa Gamón",
    },
    {
      costoTotal: 1200,
      precioVenta: 3200,
      margen: 166.7,
      fechaDesde: "2026-01-01T03:00:00.000Z",
      fechaHasta: "2026-06-01T15:00:00.000Z",
      motivo: "Alta",
      motivoEtiqueta: "Alta",
      usuario: "Sistema",
    },
  ],
};

const insumoSinRegistros: HistoricoInsumo = {
  insumo: { id: "i1", nombre: "Harina 0000", unidad: "kg" },
  periodo: { desde: "2025-11-15", hasta: "2026-11-14" },
  hayRegistros: false,
  huboCambios: false,
  vigente: null,
  variacion: null,
  registros: [],
};

function simularApi(respuestas: Record<string, unknown>) {
  const simulado = vi.fn((ruta: string) => {
    const clave = Object.keys(respuestas).find((k) => String(ruta).includes(k));
    return Promise.resolve(
      new Response(JSON.stringify(clave ? respuestas[clave] : []), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

beforeEach(() => {
  parametros = new URLSearchParams();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("HistoricoPrecios", () => {
  it("sin elegir nada, pide elegir un producto o un insumo", () => {
    simularApi({});
    renderConProveedores(<HistoricoPrecios />);

    expect(screen.getByText("Elegí un producto o un insumo.")).toBeInTheDocument();
  });

  it("busca un producto, elige la presentación y muestra su histórico", async () => {
    const simulado = simularApi({
      "historico-precios/productos": [
        {
          id: "p1",
          nombre: "Chocotorta",
          activo: true,
          presentaciones: [
            { id: "m1", nombre: "Porción", activo: true },
            { id: "m2", nombre: "Entera", activo: true },
          ],
        },
      ],
      "historico-precios/presentaciones/m1": presentacion,
    });
    renderConProveedores(<HistoricoPrecios />);

    await userEvent.type(screen.getByLabelText("Nombre del producto"), "choco");
    await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await userEvent.click(await screen.findByRole("button", { name: "Chocotorta" }));
    await userEvent.selectOptions(screen.getByLabelText("Presentación de Chocotorta"), "m1");

    const resumen = await screen.findByRole("region", { name: "Resumen" });
    expect(within(resumen).getByText(/Variación del precio de venta/)).toHaveTextContent("6,3 %");
    expect(screen.getByText("Actualización porcentual")).toBeInTheDocument();
    expect(screen.getByText("161,5 %")).toBeInTheDocument();
    expect(simulado.mock.calls.some(([ruta]) => String(ruta).includes("presentaciones/m1"))).toBe(true);
  });

  it("llega desde la ficha de un insumo y avisa si no tiene precios", async () => {
    parametros = new URLSearchParams("insumo=i1");
    simularApi({ "historico-precios/insumos/i1": insumoSinRegistros });
    renderConProveedores(<HistoricoPrecios />);

    expect(await screen.findByText("Todavía no hay precios registrados.")).toBeInTheDocument();
  });

  it("sin cambios en el período lo indica", async () => {
    parametros = new URLSearchParams("presentacion=m1");
    simularApi({
      "historico-precios/presentaciones/m1": {
        ...presentacion,
        huboCambios: false,
        variacionPrecio: null,
        variacionCosto: null,
        registros: [presentacion.registros[0]],
      },
    });
    renderConProveedores(<HistoricoPrecios />);

    expect(await screen.findByText("Sin cambios en el período.")).toBeInTheDocument();
  });
});
