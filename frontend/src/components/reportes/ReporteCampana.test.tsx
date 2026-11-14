import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import type { EfectividadCampana, ReporteCampana as Reporte } from "@/types/reportes";
import { ReporteCampana } from "./ReporteCampana";

const efectividad = (cambios: Partial<EfectividadCampana> = {}): EfectividadCampana => ({
  contactados: 2,
  reactivados: 1,
  noRespondieron: 0,
  enSeguimiento: 1,
  tasaReactivacion: 50,
  ventasAtribuidas: 3200,
  ...cambios,
});

const reporte = (cambios: Partial<Reporte> = {}): Reporte => ({
  filtros: { desde: "2026-11-01", hasta: "2026-11-30", ejecucion: "Todas" },
  hayEjecuciones: true,
  ejecuciones: [{ id: "e1", fechaEjecucion: "2026-11-14T15:00:00.000Z", umbralAplicadoDias: 60 }],
  diasSeguimiento: 30,
  resumen: efectividad(),
  porTipo: [
    {
      tipo: "SinCompras",
      etiqueta: "Primera compra",
      efectividad: efectividad({ contactados: 1, reactivados: 0, tasaReactivacion: 0, ventasAtribuidas: 0 }),
    },
    {
      tipo: "Inactivo",
      etiqueta: "Volvió a comprar",
      efectividad: efectividad({ contactados: 1, reactivados: 1, tasaReactivacion: 100 }),
    },
  ],
  contactos: [
    {
      cliente: "Maria Perez",
      tipoMensaje: "Inactivo",
      tipoMensajeEtiqueta: "Inactivo",
      fechaContacto: "2026-11-14T15:00:00.000Z",
      estado: "Reactivado",
      estadoEtiqueta: "Reactivado",
      fechaReactivacion: "2026-11-14T16:00:00.000Z",
      montoReactivacion: 3200,
    },
    {
      cliente: "Gladis Pereyra",
      tipoMensaje: "SinCompras",
      tipoMensajeEtiqueta: "Registrado sin compras",
      fechaContacto: "2026-11-14T15:00:00.000Z",
      estado: "Contactado",
      estadoEtiqueta: "En seguimiento",
      fechaReactivacion: null,
      montoReactivacion: null,
    },
  ],
  ...cambios,
});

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

describe("ReporteCampana", () => {
  it("muestra los indicadores, los resultados por mensaje y cada cliente", async () => {
    simularRespuestas({ status: 200, cuerpo: reporte() });
    renderConProveedores(<ReporteCampana />);

    expect(await screen.findByText("Tasa de reactivación")).toBeInTheDocument();
    expect(screen.getByText("Primera compra")).toBeInTheDocument();
    expect(screen.getByText("Volvió a comprar")).toBeInTheDocument();
    expect(screen.getByText("Maria Perez")).toBeInTheDocument();
    expect(screen.getByText("En seguimiento")).toBeInTheDocument();
    expect(screen.getByText(/Contactados: 2\. Reactivados: 1/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Descargar PDF" })).toHaveAttribute(
      "href",
      expect.stringContaining("/api/reportes/campana-reactivacion/pdf?desde="),
    );
  });

  it("si la campaña nunca se ejecutó, lleva a configurarla", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: reporte({
        hayEjecuciones: false,
        ejecuciones: [],
        contactos: [],
        porTipo: [],
        resumen: efectividad({
          contactados: 0,
          reactivados: 0,
          enSeguimiento: 0,
          tasaReactivacion: null,
          ventasAtribuidas: 0,
        }),
      }),
    });
    renderConProveedores(<ReporteCampana />);

    expect(await screen.findByText("La campaña todavía no se ejecutó.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a la campaña de reactivación" })).toHaveAttribute(
      "href",
      "/panel/campana-reactivacion",
    );
  });

  it("sin ejecuciones en el período lo informa", async () => {
    simularRespuestas({ status: 200, cuerpo: reporte({ ejecuciones: [], contactos: [], porTipo: [] }) });
    renderConProveedores(<ReporteCampana />);

    expect(
      await screen.findByText("Sin campañas ejecutadas en el período seleccionado."),
    ).toBeInTheDocument();
  });
});
