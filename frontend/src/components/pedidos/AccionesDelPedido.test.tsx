import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import type { DetalleDePedidoNegocio } from "@/types/pedidos";
import { AccionesDelPedido } from "./AccionesDelPedido";

const EN_PRODUCCION = "Este pedido ya se encuentra en producción y no puede cancelarse.";

const pedido = (cambios: Partial<DetalleDePedidoNegocio> = {}) =>
  ({
    id: "p1",
    numero: 21,
    estado: "Senado",
    comercial: { tipoPedido: "Torta" },
    diseno: { tematica: "Dinosaurios", dedicatoria: "Feliz cumple", imagenes: [] },
    acciones: {
      camposModificables: ["fechaRetiro", "tematica", "dedicatoria", "notasProduccion"],
      motivoSinModificar: null,
      motivoSinCancelar: null,
    },
    control: { retiro: { fecha: "2026-12-05", hora: "10:00" }, notasProduccion: null },
    ...cambios,
  }) as unknown as DetalleDePedidoNegocio;

afterEach(() => vi.unstubAllGlobals());

describe("AccionesDelPedido", () => {
  it("en producción la cancelación está bloqueada y se explica por qué", () => {
    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({
          estado: "EnProduccion",
          acciones: {
            camposModificables: ["tematica", "notasProduccion"],
            motivoSinModificar: null,
            motivoSinCancelar: EN_PRODUCCION,
            siguienteEstado: null,
          },
        })}
        alTerminar={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Cancelar pedido" })).toBeDisabled();
    expect(screen.getByText(EN_PRODUCCION)).toBeInTheDocument();
  });

  it("en producción solo deja editar la temática y las notas", async () => {
    const fetchSimulado = simularRespuestas({ status: 200, cuerpo: pedido() });
    const alTerminar = vi.fn();
    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({
          estado: "EnProduccion",
          acciones: {
            camposModificables: ["tematica", "notasProduccion"],
            motivoSinModificar: null,
            motivoSinCancelar: "x",
            siguienteEstado: null,
          },
        })}
        alTerminar={alTerminar}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Modificar pedido" }));
    expect(screen.queryByLabelText(/^Dedicatoria/)).not.toBeInTheDocument();
    expect(screen.queryByText("Día y hora de retiro")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Notas de producción/), "Sin nueces");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    await vi.waitFor(() => expect(alTerminar).toHaveBeenCalled());
    expect(JSON.parse(fetchSimulado.mock.calls[0][1].body as string)).toEqual({
      estadoVisto: "EnProduccion",
      tematica: "Dinosaurios",
      notasProduccion: "Sin nueces",
    });
  });

  it("pide el motivo y avisa que la seña no se devuelve antes de cancelar", async () => {
    const fetchSimulado = simularRespuestas({ status: 200, cuerpo: pedido({ estado: "Cancelado" }) });
    const alTerminar = vi.fn();
    renderConProveedores(<AccionesDelPedido pedido={pedido()} alTerminar={alTerminar} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText(/la seña abonada no será devuelta/)).toBeInTheDocument();
    const confirmar = within(dialogo).getByRole("button", { name: "Confirmar cancelación" });
    expect(confirmar).toBeDisabled();

    await userEvent.type(within(dialogo).getByLabelText(/^Motivo/), "El cliente llamó");
    await userEvent.click(confirmar);

    await vi.waitFor(() => expect(alTerminar).toHaveBeenCalled());
    expect(JSON.parse(fetchSimulado.mock.calls[0][1].body as string)).toEqual({
      estadoVisto: "Senado",
      motivo: "El cliente llamó",
    });
  });

  it("muestra en el diálogo por qué el servidor no canceló", async () => {
    simularRespuestas(
      errorDelServidor(409, {
        codigo: "REGLA_DE_NEGOCIO",
        erroresGenerales: ["El pedido cambió de estado mientras lo mirabas. Revisalo y volvé a intentarlo."],
      }),
    );
    renderConProveedores(<AccionesDelPedido pedido={pedido()} alTerminar={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancelar pedido" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.type(within(dialogo).getByLabelText(/^Motivo/), "x");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar cancelación" }));
    expect(await within(dialogo).findByText(/cambió de estado mientras lo mirabas/)).toBeInTheDocument();
  });
});
