import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { CotizacionAutomatica } from "./CotizacionAutomatica";

afterEach(() => vi.unstubAllGlobals());

describe("CotizacionAutomatica", () => {
  it("pide confirmación antes de desactivarla y muestra cómo quedó", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: { activa: true, encargoAutomatico: false } },
      { status: 200, cuerpo: { activa: false, encargoAutomatico: false } },
    );
    renderConProveedores(<CotizacionAutomatica />);

    expect(await screen.findByText("Activa")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Desactivar" })[0]);
    const dialogo = screen.getByRole("dialog", { name: "¿Desactivar la cotización automática?" });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Desactivar" }));

    expect(await screen.findByText("Desactivada")).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toContain("configuracion/cotizacion-automatica");
    expect(opciones.method).toBe("PATCH");
    expect(JSON.parse(opciones.body as string)).toEqual({ activa: false });
  });

  it("se activa sin confirmación", async () => {
    simularRespuestas({ status: 200, cuerpo: { activa: false, encargoAutomatico: false } }, { status: 200, cuerpo: { activa: true, encargoAutomatico: false } });
    renderConProveedores(<CotizacionAutomatica />);

    await userEvent.click((await screen.findAllByRole("button", { name: "Activar" }))[0]);

    expect(await screen.findByText("Activa")).toBeInTheDocument();
  });

  it("el encargo automático pide confirmación antes de activarse y lo explica", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: { activa: true, encargoAutomatico: false } },
      { status: 200, cuerpo: { activa: true, encargoAutomatico: true } },
    );
    renderConProveedores(<CotizacionAutomatica />);

    await screen.findByText("Encargo automático");
    await userEvent.click(screen.getByRole("button", { name: "Activar" }));
    const dialogo = screen.getByRole("dialog", { name: "¿Activar el encargo automático?" });
    expect(dialogo).toHaveTextContent("sin preguntarte");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Activar" }));

    expect(await screen.findByText("Activo")).toBeInTheDocument();
    const [, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(opciones.body as string)).toEqual({ encargoAutomatico: true });
  });
});
