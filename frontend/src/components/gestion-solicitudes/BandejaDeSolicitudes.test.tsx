import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { BandejaDeSolicitudes, describirEspera } from "./BandejaDeSolicitudes";

const solicitud = (cambios = {}) => ({
  id: "s1",
  numeroSolicitud: 7,
  cliente: "Ana Pérez",
  tipoPedido: "Torta",
  tipoPedidoEtiqueta: "Torta personalizada",
  fechaSolicitud: "2026-11-10T13:00:00.000Z",
  fechaRetiroSolicitada: "2026-12-10T12:30:00.000Z",
  fechaLimiteRespuesta: "2026-11-12T13:00:00.000Z",
  minutosParaResponder: 2 * 24 * 60,
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("BandejaDeSolicitudes", () => {
  it("muestra la carga y después cada solicitud con su plazo, tal como lo informa el servidor", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        solicitud(),
        solicitud({ id: "s2", numeroSolicitud: 8, cliente: "Luis Gómez", minutosParaResponder: 90 }),
      ],
    });
    renderConProveedores(<BandejaDeSolicitudes />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando las solicitudes");
    expect(await screen.findByText("Solicitud N° 7 · Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText("Solicitud N° 8 · Luis Gómez")).toBeInTheDocument();
    expect(screen.getByText("Vence en 2 días")).toBeInTheDocument();
    expect(screen.getByText("Vence en 1 h")).toBeInTheDocument();
    // El retiro se muestra en hora de Argentina (12:30 UTC = 09:30).
    expect(screen.getAllByText("10/12/2026 09:30 hs")).toHaveLength(2);
  });

  it("respeta el orden del servidor y cada fila lleva al detalle de su solicitud", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [solicitud({ id: "s2", numeroSolicitud: 8 }), solicitud()],
    });
    renderConProveedores(<BandejaDeSolicitudes />);

    const enlaces = await screen.findAllByRole("link");

    expect(enlaces[0]).toHaveAttribute("href", "/panel/solicitudes/s2");
    expect(enlaces[1]).toHaveAttribute("href", "/panel/solicitudes/s1");
  });

  it("sin solicitudes pendientes, lo dice", async () => {
    simularRespuestas({ status: 200, cuerpo: [] });
    renderConProveedores(<BandejaDeSolicitudes />);

    expect(await screen.findByText("No hay solicitudes pendientes")).toBeInTheDocument();
  });

  it("si falla, muestra el mensaje del servidor y deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { erroresGenerales: ["No pudimos cargar las solicitudes."] }),
      { status: 200, cuerpo: [solicitud()] },
    );
    renderConProveedores(<BandejaDeSolicitudes />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar las solicitudes.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByText("Solicitud N° 7 · Ana Pérez")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});

describe("describirEspera", () => {
  it.each([
    [-5, "Plazo vencido"],
    [0, "Plazo vencido"],
    [45, "Vence en 45 min"],
    [60, "Vence en 1 h"],
    [23 * 60 + 59, "Vence en 23 h"],
    [24 * 60, "Vence en 1 día"],
    [3 * 24 * 60 + 100, "Vence en 3 días"],
  ])("%i minutos -> %s", (minutos, texto) => {
    expect(describirEspera(minutos)).toBe(texto);
  });
});
