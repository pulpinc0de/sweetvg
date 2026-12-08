import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AvisoNoLaborable } from "./AvisoNoLaborable";

afterEach(() => vi.unstubAllGlobals());

describe("AvisoNoLaborable", () => {
  it("avisa en la tienda los días en que el local no va a estar disponible", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        { fechaDesde: "2026-12-24", fechaHasta: "2026-12-26" },
        { fechaDesde: "2027-01-01", fechaHasta: "2027-01-01" },
      ],
    });
    renderConProveedores(<AvisoNoLaborable />);

    expect(
      await screen.findByText("El local no estará disponible del 24/12/2026 al 26/12/2026."),
    ).toBeInTheDocument();
    expect(screen.getByText("El local no estará disponible el 01/01/2027.")).toBeInTheDocument();
  });

  it("no muestra nada si no hay períodos", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: [] });
    const { container } = renderConProveedores(<AvisoNoLaborable />);
    await vi.waitFor(() => expect(simulado).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
