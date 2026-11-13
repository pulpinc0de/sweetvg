import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AvisoDeStockBajo } from "./AvisoDeStockBajo";

afterEach(() => vi.unstubAllGlobals());

describe("AvisoDeStockBajo", () => {
  it("avisa cuántos insumos están bajo el mínimo y lleva al filtro de insumos", async () => {
    simularRespuestas({ status: 200, cuerpo: { bajoMinimo: 2, nombres: ["Harina", "Manteca"] } });
    renderConProveedores(<AvisoDeStockBajo />);

    const enlace = await screen.findByRole("link", { name: /2 insumos con stock bajo/ });
    expect(enlace).toHaveAttribute("href", "/panel/insumos?bajoStock=1");
    expect(enlace).toHaveTextContent("Harina, Manteca");
  });

  it("no muestra nada si no hay insumos bajo el mínimo", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: { bajoMinimo: 0, nombres: [] } });
    const { container } = renderConProveedores(<AvisoDeStockBajo />);
    await vi.waitFor(() => expect(simulado).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
