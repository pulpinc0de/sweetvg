import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AvisoDeSolicitudes } from "./AvisoDeSolicitudes";

afterEach(() => vi.unstubAllGlobals());

describe("AvisoDeSolicitudes", () => {
  it("avisa cuántas solicitudes esperan respuesta y cuándo vence la más urgente", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: { cantidad: 3, proximoVencimiento: "2026-11-17T13:30:00.000Z" },
    });
    renderConProveedores(<AvisoDeSolicitudes />);

    const enlace = await screen.findByRole("link", { name: /Tenés 3 solicitudes sin responder/ });
    expect(enlace).toHaveAttribute("href", "/panel/solicitudes");
    expect(enlace).toHaveTextContent("La más urgente vence el martes 17/11 a las 10:30.");
  });

  it("con una sola, lo dice en singular", async () => {
    simularRespuestas({ status: 200, cuerpo: { cantidad: 1, proximoVencimiento: "2026-11-17T13:30:00.000Z" } });
    renderConProveedores(<AvisoDeSolicitudes />);

    expect(await screen.findByText("Tenés 1 solicitud sin responder")).toBeInTheDocument();
  });

  it("no muestra nada si no hay solicitudes pendientes", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: { cantidad: 0, proximoVencimiento: null } });
    const { container } = renderConProveedores(<AvisoDeSolicitudes />);
    await vi.waitFor(() => expect(simulado).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
