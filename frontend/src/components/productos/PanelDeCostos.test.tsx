import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CostosCalculados } from "@/types/productos";
import { PanelDeCostos } from "./PanelDeCostos";

const costos: CostosCalculados = {
  costo: {
    ingredientes: 1000,
    manoDeObra: 4000,
    componentes: 0,
    indirectos: 500,
    total: 5500,
    unidadesRinde: 8,
    porUnidadBase: 687.5,
  },
  presentaciones: [
    {
      id: "m1",
      nombre: "Entera",
      unidadesBase: 8,
      costo: 5500,
      precioBase: 8250,
      precioVenta: 5000,
      margenReal: -9.09,
      debajoDelCosto: true,
    },
  ],
  faltantes: [],
  advertencias: [
    'El precio de venta de "Entera" está por debajo del costo. Revisá los valores antes de guardar.',
  ],
};

describe("PanelDeCostos", () => {
  it("muestra el desglose, marca el precio debajo del costo y propone el precio base", async () => {
    const alUsar = vi.fn();
    render(<PanelDeCostos costos={costos} alUsarPrecioBase={alUsar} />);

    expect(screen.getByText("Debajo del costo")).toBeInTheDocument();
    expect(screen.getByText(/por debajo del costo/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Usar el precio base" }));
    expect(alUsar).toHaveBeenCalledWith(0, 8250);
  });

  it("explica qué falta si no se puede calcular", () => {
    render(
      <PanelDeCostos
        costos={{
          costo: null,
          presentaciones: [],
          faltantes: ["Crema todavía no tiene precio: registrá una entrada de lote."],
          advertencias: [],
        }}
      />,
    );
    expect(screen.getByText(/Crema todavía no tiene precio/)).toBeInTheDocument();
  });

  it("sin datos invita a completar el formulario", () => {
    render(<PanelDeCostos costos={null} />);
    expect(screen.getByText(/Completá una presentación/)).toBeInTheDocument();
  });
});
