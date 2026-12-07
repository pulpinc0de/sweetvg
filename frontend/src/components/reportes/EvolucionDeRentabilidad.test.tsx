import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { falla, renderConProveedores, simularApi } from "@/test/utilidades";
import { DetalleDelMes, EvolucionDeRentabilidad } from "./EvolucionDeRentabilidad";

const resultado = {
  vendido: 240000,
  sinCosto: 5000,
  costo: 150000,
  ganancia: 85000,
  margen: 36.2,
  comprasInsumos: 90000,
};

const evolucion = {
  meses: [{ mes: "2026-12", etiqueta: "dic 26", ...resultado }],
  total: resultado,
  avisoTortas: "Costo parcial: no incluye los ingredientes base.",
};

const ruta = "GET reportes/rentabilidad/mensual";

afterEach(() => vi.unstubAllGlobals());

describe("Ganancia mes a mes", () => {
  it("muestra los totales, los números de cada mes y los avisos", async () => {
    simularApi({ [ruta]: evolucion });
    renderConProveedores(<EvolucionDeRentabilidad />);

    expect(await screen.findByText("Ver los números de cada mes")).toBeInTheDocument();
    expect(screen.getByText("dic 26", { selector: "th" })).toBeInTheDocument();
    expect(screen.getByText(/no entran en la ganancia/)).toBeInTheDocument();
    expect(screen.getByText(/Tortas personalizadas: Costo parcial/)).toBeInTheDocument();
  });

  it("al cambiar el período vuelve a pedir los datos", async () => {
    const llamadas = simularApi({ [ruta]: evolucion });
    renderConProveedores(<EvolucionDeRentabilidad />);
    await screen.findByText("Ver los números de cada mes");

    await userEvent.selectOptions(screen.getByLabelText("Mostrar"), "12");

    await vi.waitFor(() =>
      expect(llamadas.mock.calls.some(([url]) => url.includes("meses=12"))).toBe(true),
    );
  });

  it("sin ventas ni compras lo dice, y si falla deja reintentar", async () => {
    const nada = { vendido: 0, sinCosto: 0, costo: 0, ganancia: 0, margen: null, comprasInsumos: 0 };
    simularApi({ [ruta]: { meses: [], total: nada, avisoTortas: null } });
    const vacia = renderConProveedores(<EvolucionDeRentabilidad />);
    expect(await screen.findByText("Todavía no hay datos")).toBeInTheDocument();
    vacia.unmount();

    simularApi({ [ruta]: () => falla(500, { erroresGenerales: ["Sin datos."] }) });
    renderConProveedores(<EvolucionDeRentabilidad />);
    await userEvent.click(await screen.findByRole("button", { name: "Intentar de nuevo" }));
  });

  it("al pasar por un mes muestra su detalle", () => {
    const mes = evolucion.meses[0];
    render(<DetalleDelMes active payload={[{ payload: mes }]} />);
    expect(screen.getByText(/36,2 %/)).toBeInTheDocument();
  });
});
