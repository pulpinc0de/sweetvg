import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { Rentabilidad, ReporteRentabilidad as Reporte } from "@/types/reportes";
import { ReporteRentabilidad } from "./ReporteRentabilidad";

const rentabilidad = (cambios: Partial<Rentabilidad> = {}): Rentabilidad => ({
  unidades: 3,
  ingresos: 12000,
  ingresosSinCosto: 0,
  costo: 4800,
  ganancia: 7200,
  margen: 60,
  costoCambio: false,
  ...cambios,
});

const reporte = (cambios: Partial<Reporte> = {}): Reporte => ({
  filtros: { desde: "2026-11-01", hasta: "2026-11-30", canal: "Todos", categoria: "Todas", producto: "Todos" },
  hayVentas: true,
  resumen: rentabilidad(),
  productos: [
    {
      productoId: "p1",
      nombre: "Chocotorta",
      categoria: "Tortas",
      ...rentabilidad({ costoCambio: true }),
      presentaciones: [
        { modalidadId: "m1", nombre: "Porción", ...rentabilidad({ costoCambio: true }) },
      ],
    },
    {
      productoId: "p2",
      nombre: "Alfajor",
      categoria: "Galletitas",
      ...rentabilidad({ ingresos: 500, costo: 600, ganancia: -100, margen: -20 }),
      presentaciones: [
        {
          modalidadId: "m2",
          nombre: "Unidad",
          ...rentabilidad({ ingresos: 500, costo: 600, ganancia: -100, margen: -20 }),
        },
      ],
    },
  ],
  categorias: [{ categoriaId: "c1", nombre: "Tortas", productos: 1, ...rentabilidad() }],
  totalProductos: rentabilidad(),
  tortas: {
    ...rentabilidad({ unidades: 2, ingresos: 50000, costo: 20000, ganancia: 30000, margen: 60 }),
    leyenda: "Costo parcial: no incluye los ingredientes base.",
  },
  senasRetenidas: {
    total: 15000,
    pedidos: [{ pedido: "Pedido N° 9", cliente: "Ana Pérez", fecha: "2026-11-05", monto: 15000 }],
  },
  ...cambios,
});

/** Responde según la ruta: categorías, productos o el reporte. */
function simularApi(...reportes: Reporte[]) {
  const pendientes = [...reportes];
  const simulado = vi.fn((ruta: string) => {
    const texto = String(ruta);
    const cuerpo = texto.includes("rentabilidad/mensual")
      ? { meses: [], total: { vendido: 0, sinCosto: 0, costo: 0, ganancia: 0, margen: null, comprasInsumos: 0 }, avisoTortas: null }
      : texto.includes("reportes/categorias")
      ? [{ id: "c1", nombre: "Tortas" }]
      : texto.includes("reportes/productos")
        ? [
            { id: "p1", nombre: "Chocotorta", categoriaId: "c1" },
            { id: "p2", nombre: "Alfajor", categoriaId: "c2" },
          ]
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

afterEach(() => vi.unstubAllGlobals());

describe("ReporteRentabilidad", () => {
  it("muestra el resumen, las tablas, las tortas y las señas retenidas", async () => {
    simularApi(reporte());
    renderConProveedores(<ReporteRentabilidad />);

    const resumen = await screen.findByRole("region", { name: "Resumen" });
    expect(within(resumen).getByText("Margen sobre ventas")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Por categoría" })).getByText("Total productos")).toBeInTheDocument();
    const productos = screen.getByRole("region", { name: "Por producto" });
    expect(within(productos).getByText("Cambió el costo")).toBeInTheDocument();
    expect(within(productos).getAllByText("-20 %")[0]).toHaveClass("text-error");
    expect(screen.getByText("Costo parcial: no incluye los ingredientes base.")).toBeInTheDocument();
    expect(screen.getByText(/Pedido N° 9 · Ana Pérez/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Descargar Excel" })).toHaveAttribute(
      "href",
      expect.stringContaining("/api/reportes/rentabilidad/excel?desde="),
    );
  });

  it("avisa cuando hay ingresos sin costo registrado", async () => {
    simularApi(reporte({ resumen: rentabilidad({ ingresosSinCosto: 3000 }) }));
    renderConProveedores(<ReporteRentabilidad />);

    expect(await screen.findByText(/corresponden a ventas sin costo registrado/)).toBeInTheDocument();
  });

  it("el filtro de producto se limita a la categoría elegida y se aplica al generar", async () => {
    const simulado = simularApi(reporte(), reporte());
    renderConProveedores(<ReporteRentabilidad />);
    await screen.findByRole("region", { name: "Resumen" });

    await userEvent.selectOptions(screen.getByLabelText("Categoría"), "c1");
    const producto = screen.getByLabelText("Producto");
    expect(within(producto).queryByRole("option", { name: "Alfajor" })).not.toBeInTheDocument();
    await userEvent.selectOptions(producto, "p1");
    await userEvent.click(screen.getByRole("button", { name: "Generar reporte" }));

    await vi.waitFor(() =>
      expect(
        simulado.mock.calls.some(
          ([ruta]) => String(ruta).includes("categoriaId=c1") && String(ruta).includes("productoId=p1"),
        ),
      ).toBe(true),
    );
  });

  it("sin ventas muestra el estado vacío y no ofrece descargar", async () => {
    simularApi(reporte({ hayVentas: false, productos: [], categorias: [], tortas: null }));
    renderConProveedores(<ReporteRentabilidad />);

    expect(await screen.findByText("Sin ventas en el período seleccionado.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Descargar PDF" })).not.toBeInTheDocument();
  });
});
