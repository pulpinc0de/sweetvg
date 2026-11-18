import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { PeriodosNoLaborables } from "./PeriodosNoLaborables";

afterEach(() => vi.unstubAllGlobals());

const periodo = (cambios = {}) => ({
  id: "p1",
  fechaDesde: "2026-12-24",
  fechaHasta: "2026-12-26",
  motivo: "Navidad",
  terminado: false,
  restriccionEliminar: null,
  ...cambios,
});

async function completar(desde: string, hasta: string, motivo: string) {
  await userEvent.type(screen.getByLabelText(/Desde/), desde);
  await userEvent.type(screen.getByLabelText(/Hasta/), hasta);
  await userEvent.type(screen.getByLabelText(/Motivo/), motivo);
  await userEvent.click(screen.getByRole("button", { name: "Guardar período" }));
  await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar período" }));
}

describe("PeriodosNoLaborables", () => {
  it("guarda el período y muestra los pedidos activos afectados", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: [] },
      {
        status: 201,
        cuerpo: {
          periodo: periodo(),
          pedidosAfectados: [
            {
              id: "x",
              numeroPedido: 15,
              cliente: "Ana Pérez",
              telefono: "3751400000",
              email: null,
              fechaEntregaComprometida: "2026-12-25T18:00:00.000Z",
              estado: "Señado",
              tipoPedido: "Torta personalizada",
            },
          ],
        },
      },
      { status: 200, cuerpo: [periodo()] },
    );
    renderConProveedores(<PeriodosNoLaborables />);
    expect(await screen.findByText("No hay días no laborables cargados")).toBeInTheDocument();

    await completar("2026-12-24", "2026-12-26", "Navidad");

    expect(await screen.findByText(/1 pedido activo se retira dentro del período/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "N° 15" })).toHaveAttribute("href", "/panel/pedidos/x");
    expect(screen.getByText("3751400000")).toBeInTheDocument();
    const [, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(opciones.body as string)).toEqual({
      fechaDesde: "2026-12-24",
      fechaHasta: "2026-12-26",
      motivo: "Navidad",
    });
  });

  it("muestra junto al campo lo que rechaza el servidor", async () => {
    simularRespuestas(
      { status: 200, cuerpo: [] },
      errorDelServidor(422, {
        errores: { fechaHasta: ["La fecha de fin debe ser posterior o igual a la fecha de inicio."] },
      }),
    );
    renderConProveedores(<PeriodosNoLaborables />);
    await screen.findByText("No hay días no laborables cargados");

    await completar("2026-12-26", "2026-12-24", "Navidad");

    expect(
      await screen.findByText("La fecha de fin debe ser posterior o igual a la fecha de inicio."),
    ).toBeInTheDocument();
  });

  it("pide confirmación para eliminar y no ofrece eliminar uno en curso", async () => {
    const simulado = simularRespuestas(
      {
        status: 200,
        cuerpo: [
          periodo(),
          periodo({
            id: "p2",
            fechaDesde: "2026-11-10",
            fechaHasta: "2026-11-20",
            motivo: "Vacaciones",
            restriccionEliminar: "El período ya empezó: no se puede eliminar.",
          }),
        ],
      },
      { status: 204 },
      { status: 200, cuerpo: [] },
    );
    renderConProveedores(<PeriodosNoLaborables />);

    expect(await screen.findByText("En curso")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Eliminar" })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    const dialogo = screen.getByRole("dialog", {
      name: /¿Eliminar el período 24\/12\/2026 al 26\/12\/2026\?/,
    });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Eliminar" }));

    await vi.waitFor(() => expect(simulado).toHaveBeenCalledTimes(3));
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toContain("periodos-no-laborables/p1");
    expect(opciones.method).toBe("DELETE");
  });
});
