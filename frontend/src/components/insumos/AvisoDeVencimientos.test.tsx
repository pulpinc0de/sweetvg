import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AvisoDeVencimientos } from "./AvisoDeVencimientos";

afterEach(() => vi.unstubAllGlobals());

describe("AvisoDeVencimientos", () => {
  it("avisa cuántos lotes están vencidos y por vencer, con acceso a la consulta", async () => {
    simularRespuestas({ status: 200, cuerpo: { vencidos: 1, porVencer: 3, diasAlerta: 15 } });
    renderConProveedores(<AvisoDeVencimientos />);

    const enlace = await screen.findByRole("link", { name: /Lotes de insumos para revisar/ });
    expect(enlace).toHaveAttribute("href", "/panel/lotes-por-vencer");
    expect(enlace).toHaveTextContent("1 lote vencido · 3 lotes vencen en los próximos 15 días");
  });

  it("no muestra nada si no hay lotes para revisar", async () => {
    const simulado = simularRespuestas({
      status: 200,
      cuerpo: { vencidos: 0, porVencer: 0, diasAlerta: 15 },
    });
    const { container } = renderConProveedores(<AvisoDeVencimientos />);

    await vi.waitFor(() => expect(simulado).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
