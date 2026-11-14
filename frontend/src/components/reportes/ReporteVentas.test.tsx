import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { ReporteVentas as Reporte } from "@/types/reportes";
import { ReporteVentas } from "./ReporteVentas";

const reporte = (cambios: Partial<Reporte> = {}): Reporte => ({
  filtros: { desde: "2026-11-01", hasta: "2026-11-30", canal: "Todos", categoria: "Todas", cliente: "Todos" },
  resumen: { cantidad: 2, total: 9000, ticketPromedio: 4500 },
  porCanal: [
    {
      canal: "Mostrador",
      etiqueta: "Mostrador",
      cantidad: 1,
      total: 5000,
      ticketPromedio: 5000,
      porcentaje: 55.6,
    },
    {
      canal: "PedidoPersonalizado",
      etiqueta: "Pedidos personalizados",
      cantidad: 1,
      total: 4000,
      ticketPromedio: 4000,
      porcentaje: 44.4,
    },
  ],
  masVendidosPorUnidades: [{ descripcion: "Alfajor — Unidad", cantidad: 10, monto: 5000 }],
  masVendidosPorMonto: [{ descripcion: "Alfajor — Unidad", cantidad: 10, monto: 5000 }],
  agrupacion: "dia",
  evolucion: [{ desde: "2026-11-03", etiqueta: "03/11", cantidad: 2, total: 9000 }],
  detalle: [
    {
      canal: "Mostrador",
      etiqueta: "Mostrador",
      cantidad: 1,
      total: 5000,
      ticketPromedio: 5000,
      porcentaje: 55.6,
      dias: [
        {
          fecha: "2026-11-03",
          cantidad: 1,
          total: 5000,
          ticketPromedio: 5000,
          transacciones: [
            {
              comprobante: "Venta N° 41",
              hora: "10:15",
              cliente: "Consumidor final",
              medioPago: "Efectivo",
              monto: 5000,
            },
          ],
        },
      ],
    },
  ],
  ...cambios,
});

/** Responde según la ruta pedida: categorías o el reporte. */
function simularApi(...reportes: Reporte[]) {
  const pendientes = [...reportes];
  const simulado = vi.fn((ruta: string) => {
    const cuerpo = ruta.includes("reportes/categorias")
      ? [{ id: "c1", nombre: "Tortas" }]
      : pendientes.length > 1
        ? pendientes.shift()
        : pendientes[0];
    return Promise.resolve(
      new Response(JSON.stringify(cuerpo), { status: 200, headers: { "content-type": "application/json" } }),
    );
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

beforeEach(() => {
  // El gráfico mide su contenedor: jsdom no trae ResizeObserver.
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

describe("ReporteVentas", () => {
  it("muestra los indicadores, los canales, los más vendidos y el detalle con corte de control", async () => {
    simularApi(reporte());
    renderConProveedores(<ReporteVentas />);

    expect(await screen.findByText("Total recaudado")).toBeInTheDocument();
    expect(screen.getByText("Ticket promedio").nextSibling).toHaveTextContent("4.500");
    expect(
      within(screen.getByRole("region", { name: "Por canal" })).getByText("Pedidos personalizados"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("1. Alfajor — Unidad")).toHaveLength(2);
    expect(screen.getByText("Venta N° 41")).toBeInTheDocument();
    expect(screen.getByText("Subtotal del día: 1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Descargar PDF" })).toHaveAttribute(
      "href",
      expect.stringContaining("/api/reportes/ventas/pdf?desde="),
    );
  });

  it("aplica los filtros recién al generar el reporte", async () => {
    const simulado = simularApi(reporte(), reporte());
    renderConProveedores(<ReporteVentas />);
    await screen.findByText("Total recaudado");

    await userEvent.selectOptions(screen.getByLabelText("Canal"), "Mostrador");
    await userEvent.click(screen.getByRole("button", { name: "Generar reporte" }));

    await vi.waitFor(() =>
      expect(simulado.mock.calls.some(([ruta]) => String(ruta).includes("canal=Mostrador"))).toBe(true),
    );
  });

  it("sin ventas muestra el estado vacío y no ofrece descargar", async () => {
    simularApi(reporte({ resumen: { cantidad: 0, total: 0, ticketPromedio: 0 }, detalle: [], porCanal: [] }));
    renderConProveedores(<ReporteVentas />);

    expect(await screen.findByText("Sin registros para el período seleccionado.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Descargar PDF" })).not.toBeInTheDocument();
    expect(within(document.body).queryByText("Detalle")).not.toBeInTheDocument();
  });
});
