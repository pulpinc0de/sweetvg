import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { CotizacionAutomatica } from "./CotizacionAutomatica";

afterEach(() => vi.unstubAllGlobals());

describe("CotizacionAutomatica", () => {
  it("pide confirmación antes de desactivarla y muestra cómo quedó", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: { activa: true } },
      { status: 200, cuerpo: { activa: false } },
    );
    renderConProveedores(<CotizacionAutomatica />);

    expect(await screen.findByText("Activa")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Desactivar" }));
    const dialogo = screen.getByRole("dialog", { name: "¿Desactivar la cotización automática?" });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Desactivar" }));

    expect(await screen.findByText("Desactivada")).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toContain("configuracion/cotizacion-automatica");
    expect(opciones.method).toBe("PATCH");
    expect(JSON.parse(opciones.body as string)).toEqual({ activa: false });
  });

  it("se activa sin confirmación", async () => {
    simularRespuestas({ status: 200, cuerpo: { activa: false } }, { status: 200, cuerpo: { activa: true } });
    renderConProveedores(<CotizacionAutomatica />);

    await userEvent.click(await screen.findByRole("button", { name: "Activar" }));

    expect(await screen.findByText("Activa")).toBeInTheDocument();
  });
});
