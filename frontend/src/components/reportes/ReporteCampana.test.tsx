import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import type { ComparacionDeGrupo, EfectividadCampana, ReporteCampana as Reporte } from "@/types/reportes";
import { ReporteCampana } from "./ReporteCampana";

const efectividad = (cambios: Partial<EfectividadCampana> = {}): EfectividadCampana => ({
  contactados: 2,
  reactivados: 1,
  noRespondieron: 0,
  enSeguimiento: 1,
  tasaReactivacion: 50,
  ventasAtribuidas: 3200,
  usaronCupon: 1,
  ventasConCupon: 2880,
  descuentoOtorgado: 320,
  ...cambios,
});

const porcentaje = (p: number, papel: string, gananciaPorContactado: number) => ({
  porcentaje: p,
  papel,
  contactados: 40,
  usaronCupon: 4,
  tasaUso: 10,
  ventasConCupon: 80000,
  descuentoOtorgado: 8000,
  costoVendido: 48000,
  costoIncompleto: false,
  ganancia: gananciaPorContactado * 40,
  gananciaPorContactado,
});

const conRecomendacion: ComparacionDeGrupo = {
  segmento: "Ocasional",
  etiqueta: "Ocasional",
  porcentajes: [porcentaje(10, "principal", 800), porcentaje(20, "de prueba", 1500)],
  recomendacion: {
    porcentaje: 20,
    cambiaElPrincipal: true,
    mensaje:
      "Con el 20%, cada cliente contactado dejó $ 1.500,00 de ganancia, contra $ 800,00 con el 10%. Te recomendamos usar el 20% como principal.",
  },
  aviso: null,
};

const reporte = (cambios: Partial<Reporte> = {}): Reporte => ({
  filtros: { desde: "2026-11-01", hasta: "2026-11-30", ejecucion: "Todas" },
  hayEjecuciones: true,
  ejecuciones: [{ id: "e1", fechaEjecucion: "2026-11-14T15:00:00.000Z", umbralAplicadoDias: 60 }],
  diasSeguimiento: 30,
  resumen: efectividad(),
  porSegmento: [
    {
      segmento: "SinCompras",
      etiqueta: "Nunca compró",
      efectividad: efectividad({ contactados: 1, reactivados: 0, tasaReactivacion: 0, ventasAtribuidas: 0 }),
    },
    {
      segmento: "Ocasional",
      etiqueta: "Ocasional",
      efectividad: efectividad({ contactados: 1, reactivados: 1, tasaReactivacion: 100 }),
    },
  ],
  cupones: [
    {
      segmento: "SinCompras",
      etiqueta: "Nunca compró",
      porcentajes: [porcentaje(10, "principal", 0)],
      recomendacion: null,
      aviso: "Para recomendar, cada porcentaje (10% y 15%) tiene que llegar a 10 clientes contactados.",
    },
  ],
  minimoParaRecomendar: 10,
  contactos: [
    {
      cliente: "Maria Perez",
      segmento: "Ocasional",
      segmentoEtiqueta: "Ocasional",
      fechaContacto: "2026-11-14T15:00:00.000Z",
      estado: "Reactivado",
      estadoEtiqueta: "Reactivado",
      fechaReactivacion: "2026-11-14T16:00:00.000Z",
      montoReactivacion: 3200,
      cupon: { codigo: "K7Q2MX9P", porcentaje: 10, numeroVenta: 41, descuento: 320 },
    },
    {
      cliente: "Gladis Pereyra",
      segmento: "SinCompras",
      segmentoEtiqueta: "Nunca compró",
      fechaContacto: "2026-11-14T15:00:00.000Z",
      estado: "Contactado",
      estadoEtiqueta: "En seguimiento",
      fechaReactivacion: null,
      montoReactivacion: null,
      cupon: { codigo: "B3XT9QWE", porcentaje: 10, numeroVenta: null, descuento: null },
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
  it("muestra los indicadores, los resultados por grupo y cada cliente con su cupón", async () => {
    simularRespuestas({ status: 200, cuerpo: reporte() });
    renderConProveedores(<ReporteCampana />);

    expect(await screen.findByText("Tasa de reactivación")).toBeInTheDocument();
    expect(screen.getByText("Usaron el cupón")).toBeInTheDocument();
    expect(screen.getByText("Descuento otorgado")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Por grupo de clientes" })).toBeInTheDocument();
    expect(screen.getByText("Maria Perez")).toBeInTheDocument();
    expect(screen.getByText(/Usado en la venta N° 41/)).toBeInTheDocument();
    expect(screen.getByText("Sin usar")).toBeInTheDocument();
    expect(screen.getByText(/\(10% y 15%\) tiene que llegar a 10 clientes contactados/)).toBeInTheDocument();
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
        porSegmento: [], cupones: [],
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
    simularRespuestas({ status: 200, cuerpo: reporte({ ejecuciones: [], contactos: [], porSegmento: [], cupones: [] }) });
    renderConProveedores(<ReporteCampana />);

    expect(
      await screen.findByText("Sin campañas ejecutadas en el período seleccionado."),
    ).toBeInTheDocument();
  });

  it("compara los porcentajes y, si el Administrador acepta, cambia el principal", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: reporte({ cupones: [conRecomendacion] }) },
      { status: 200, cuerpo: {} },
      // Después de cambiar el porcentaje, el reporte se vuelve a pedir.
      { status: 200, cuerpo: reporte({ cupones: [conRecomendacion] }) },
    );
    renderConProveedores(<ReporteCampana />);

    const tabla = await screen.findByRole("table", { name: "Porcentajes del cupón para ocasional" });
    expect(within(tabla).getByText("$ 1.500")).toBeInTheDocument();
    expect(screen.getByText(/Te recomendamos usar el 20% como principal/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Usar el 20% como principal" }));
    const dialogo = await screen.findByRole("dialog", { name: "¿Cambiar el porcentaje principal?" });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, usarlo como principal" }));

    expect(await screen.findByText(/el cupón principal para ocasional es del 20%/)).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toContain("campana-reactivacion/usar-recomendado");
    expect(JSON.parse(opciones.body as string)).toEqual({ segmento: "Ocasional", porcentaje: 20 });
  });
});
