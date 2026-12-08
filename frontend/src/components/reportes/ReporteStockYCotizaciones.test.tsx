import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { DetalleSolicitudCotizacion, HistorialCotizaciones, ReporteStock } from "@/types/reportes";
import { ReporteStockYCotizaciones } from "./ReporteStockYCotizaciones";

const stock = (cambios: Partial<ReporteStock> = {}): ReporteStock => ({
  filtros: { estado: "Todos", proveedor: "Todos" },
  hayInsumos: true,
  resumen: { total: 2, normal: 1, critico: 1, agotado: 0 },
  insumos: [
    {
      id: "i1",
      nombre: "Harina 0000",
      unidad: "kg",
      stockActual: 4,
      stockMinimo: 10,
      stockMaximo: 50,
      proveedor: "Molino Sur",
      estado: "Critico",
      estadoEtiqueta: "Crítico",
    },
    {
      id: "i2",
      nombre: "Esencia de vainilla",
      unidad: "ml",
      stockActual: 500,
      stockMinimo: 500,
      stockMaximo: 2000,
      proveedor: null,
      estado: "Normal",
      estadoEtiqueta: "Normal",
    },
  ],
  ...cambios,
});

const historial = (cambios: Partial<HistorialCotizaciones> = {}): HistorialCotizaciones => ({
  filtros: { proveedor: "Todos", desde: null, hasta: null, estado: "Todos" },
  haySolicitudes: true,
  solicitudes: [
    {
      id: "s1",
      numero: 7,
      fechaEnvio: "2026-11-13T13:30:00.000Z",
      proveedor: "Molino Sur",
      insumos: ["Harina 0000 (46 kg)"],
      estado: "Enviada",
      estadoEtiqueta: "Enviada",
    },
  ],
  ...cambios,
});

const detalle: DetalleSolicitudCotizacion = {
  id: "s1",
  numero: 7,
  fechaEnvio: "2026-11-13T13:30:00.000Z",
  proveedor: { nombre: "Molino Sur", contacto: "Ana", telefono: null },
  emailDestino: "ventas@molino.test",
  estado: "Enviada",
  estadoEtiqueta: "Enviada",
  items: [{ insumo: "Harina 0000", cantidad: 46, unidad: "kg" }],
  urlPdf: "https://almacenamiento.test/solicitud-7.pdf?firma=abc",
};

/** Responde según la ruta pedida: proveedores, stock, historial o detalle. */
function simularApi(respuestas: { stock?: ReporteStock; historial?: HistorialCotizaciones } = {}) {
  const simulado = vi.fn((ruta: string) => {
    const texto = String(ruta);
    const cuerpo = texto.includes("reportes/proveedores")
      ? [{ id: "pr1", nombre: "Molino Sur", activo: true }]
      : texto.includes("reportes/stock-insumos")
        ? (respuestas.stock ?? stock())
        : texto.includes("reportes/solicitudes-cotizacion/s1")
          ? detalle
          : (respuestas.historial ?? historial());
    return Promise.resolve(
      new Response(JSON.stringify(cuerpo), { status: 200, headers: { "content-type": "application/json" } }),
    );
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => vi.unstubAllGlobals());

describe("ReporteStockYCotizaciones", () => {
  it("muestra el stock con su estado y las descargas", async () => {
    simularApi();
    renderConProveedores(<ReporteStockYCotizaciones />);

    const seccion = await screen.findByRole("region", { name: "Stock actual" });
    expect(await within(seccion).findByRole("link", { name: "Harina 0000" })).toHaveAttribute(
      "href",
      "/panel/insumos/i1",
    );
    expect(within(seccion).getByText("Crítico")).toBeInTheDocument();
    expect(within(seccion).getByText("Sin asignar")).toBeInTheDocument();
    expect(within(seccion).getByRole("link", { name: "Descargar Excel" })).toHaveAttribute(
      "href",
      "/api/reportes/stock-insumos/excel",
    );
  });

  it("sin insumos registrados lleva a Insumos", async () => {
    simularApi({
      stock: stock({ hayInsumos: false, insumos: [], resumen: { total: 0, normal: 0, critico: 0, agotado: 0 } }),
    });
    renderConProveedores(<ReporteStockYCotizaciones />);

    expect(await screen.findByText("No hay insumos registrados.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Insumos" })).toHaveAttribute("href", "/panel/insumos");
  });

  it("filtra el stock por estado al elegirlo", async () => {
    const simulado = simularApi();
    renderConProveedores(<ReporteStockYCotizaciones />);
    const seccion = await screen.findByRole("region", { name: "Stock actual" });
    await within(seccion).findByText("Harina 0000");

    await userEvent.selectOptions(within(seccion).getByLabelText("Estado"), "Agotado");

    await vi.waitFor(() =>
      expect(
        simulado.mock.calls.some(([ruta]) => String(ruta).includes("stock-insumos?estado=Agotado")),
      ).toBe(true),
    );
  });

  it("lista las solicitudes y abre el detalle con el enlace al PDF", async () => {
    simularApi();
    renderConProveedores(<ReporteStockYCotizaciones />);

    await userEvent.click(await screen.findByRole("button", { name: "Ver el detalle de la solicitud N° 7" }));

    const dialogo = await screen.findByRole("dialog", { name: "Solicitud de cotización N° 7" });
    expect(within(dialogo).getByText("ventas@molino.test")).toBeInTheDocument();
    expect(within(dialogo).getByRole("link", { name: "Ver el PDF enviado" })).toHaveAttribute(
      "href",
      detalle.urlPdf,
    );
  });

  it("si nunca se generaron solicitudes explica cómo activarlas", async () => {
    simularApi({ historial: historial({ haySolicitudes: false, solicitudes: [] }) });
    renderConProveedores(<ReporteStockYCotizaciones />);

    expect(await screen.findByText("Sin solicitudes de cotización generadas.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Parámetros" })).toHaveAttribute("href", "/panel/parametros");
  });

  it("aplica los filtros del historial recién al filtrar", async () => {
    const simulado = simularApi();
    renderConProveedores(<ReporteStockYCotizaciones />);
    const seccion = await screen.findByRole("region", { name: "Historial de solicitudes de cotización" });
    await within(seccion).findByText("Harina 0000 (46 kg)");

    await userEvent.selectOptions(within(seccion).getByLabelText("Estado"), "ErrorEnvio");
    expect(simulado.mock.calls.some(([ruta]) => String(ruta).includes("estado=ErrorEnvio"))).toBe(false);
    await userEvent.click(within(seccion).getByRole("button", { name: "Filtrar" }));

    await vi.waitFor(() =>
      expect(simulado.mock.calls.some(([ruta]) => String(ruta).includes("estado=ErrorEnvio"))).toBe(true),
    );
  });
});
