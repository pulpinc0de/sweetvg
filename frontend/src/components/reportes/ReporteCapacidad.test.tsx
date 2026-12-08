import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { ReporteCapacidad as Reporte } from "@/types/reportes";
import { ReporteCapacidad } from "./ReporteCapacidad";

const reporte = (cambios: Partial<Reporte> = {}): Reporte => ({
  semana: { desde: "2026-11-09", hasta: "2026-11-15", esLaActual: true },
  filtros: { estado: "Todos", cliente: "Todos", incluirTerminados: false },
  capacidad: {
    pedidos: 8,
    capacidadMaxima: 10,
    porcentaje: 80,
    porcentajeAlerta: 80,
    nivel: "Alerta",
    mensaje: "La semana se está llenando.",
  },
  pedidos: [
    {
      id: "p1",
      numero: 15,
      cliente: "Ana Pérez",
      fechaEntrega: "2026-11-12T13:00:00.000Z",
      estado: "Senado",
      estadoEtiqueta: "Señado",
      descripcion: "Torta de 2 pisos, 3 kg",
      montoTotal: 48000,
    },
  ],
  totales: { cantidad: 1, montoTotal: 48000 },
  porDia: [{ fecha: "2026-11-12", cantidad: 1 }],
  ...cambios,
});

/** Responde siempre con el reporte indicado y guarda las rutas pedidas. */
function simularApi(...reportes: Reporte[]) {
  const pendientes = [...reportes];
  const simulado = vi.fn<(ruta: string) => Promise<Response>>(() => {
    const cuerpo = pendientes.length > 1 ? pendientes.shift() : pendientes[0];
    return Promise.resolve(
      new Response(JSON.stringify(cuerpo), { status: 200, headers: { "content-type": "application/json" } }),
    );
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => vi.unstubAllGlobals());

describe("ReporteCapacidad", () => {
  it("muestra la semana, la ocupación que calculó el servidor y los pedidos", async () => {
    simularApi(reporte());
    renderConProveedores(<ReporteCapacidad />);

    expect(await screen.findByText("Semana del 09/11/2026 al 15/11/2026 (actual)")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Ocupación de la semana" })).toHaveAttribute(
      "aria-valuenow",
      "80",
    );
    expect(screen.getByText(/8 pedidos comprometidos de 10 posibles/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver el pedido N° 15" })).toHaveAttribute("href", "/panel/pedidos/p1");
    expect(screen.getByText("Torta de 2 pisos, 3 kg")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Descargar PDF" })).toHaveAttribute(
      "href",
      "/api/reportes/pedidos-capacidad/pdf",
    );
  });

  it("pasa a la semana siguiente pidiendo el lunes que sigue", async () => {
    const simulado = simularApi(reporte());
    renderConProveedores(<ReporteCapacidad />);
    await screen.findByText(/Semana del 09\/11\/2026/);

    await userEvent.click(screen.getByRole("button", { name: "Semana siguiente →" }));

    await vi.waitFor(() =>
      expect(
        simulado.mock.calls.some(([ruta]) => String(ruta).includes("semana=2026-11-16")),
      ).toBe(true),
    );
  });

  it("filtra por estado al elegirlo", async () => {
    const simulado = simularApi(reporte());
    renderConProveedores(<ReporteCapacidad />);
    await screen.findByText(/Semana del/);

    await userEvent.selectOptions(screen.getByLabelText("Estado"), "EnProduccion");

    await vi.waitFor(() =>
      expect(simulado.mock.calls.some(([ruta]) => String(ruta).includes("estado=EnProduccion"))).toBe(
        true,
      ),
    );
  });

  it("sin pedidos muestra el estado vacío y no ofrece descargar", async () => {
    simularApi(reporte({ pedidos: [], totales: { cantidad: 0, montoTotal: 0 } }));
    renderConProveedores(<ReporteCapacidad />);

    expect(await screen.findByText("Sin pedidos activos para el período seleccionado.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Descargar PDF" })).not.toBeInTheDocument();
  });

  it("sin capacidad configurada lo avisa y lleva a Parámetros", async () => {
    simularApi(
      reporte({
        capacidad: {
          pedidos: 3,
          capacidadMaxima: null,
          porcentaje: null,
          porcentajeAlerta: 80,
          nivel: "NoConfigurada",
          mensaje: "No configurada. Configurá la capacidad máxima semanal en Parámetros.",
        },
      }),
    );
    renderConProveedores(<ReporteCapacidad />);

    expect(await screen.findByText(/No configurada/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Parámetros" })).toHaveAttribute("href", "/panel/parametros");
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
  });
});
