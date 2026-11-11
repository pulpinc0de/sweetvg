import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AgendaDePedidos } from "./AgendaDePedidos";

vi.mock("next/navigation", () => ({ usePathname: () => "/panel/pedidos" }));

const pedido = (cambios = {}) => ({
  id: "p1",
  numero: 21,
  cliente: "Rocío Pérez",
  telefono: "3751 40-1234",
  tipoPedido: "Torta",
  tipoPedidoEtiqueta: "Torta personalizada",
  fechaRetiro: "2026-12-05T15:00:00.000Z",
  estado: "Senado",
  estadoEtiqueta: "Señado",
  estadoPago: "SenaPagada",
  estadoPagoEtiqueta: "Seña pagada",
  saldoPendiente: 20000,
  ...cambios,
});

const respuesta = (cuerpo: unknown) => ({ status: 200, cuerpo });
const ultimaUrl = (simulado: ReturnType<typeof simularRespuestas>) =>
  String(simulado.mock.calls.at(-1)?.[0]);

afterEach(() => vi.unstubAllGlobals());

describe("AgendaDePedidos", () => {
  it("muestra la carga y después los pedidos en el orden del servidor, con el pago y el saldo que calculó", async () => {
    const simulado = simularRespuestas(
      respuesta([
        pedido(),
        pedido({
          id: "p2",
          numero: 22,
          cliente: "Bruno Díaz",
          telefono: null,
          estado: "ListoParaEntrega",
          estadoEtiqueta: "Listo para retirar",
          estadoPago: "PagadoCompleto",
          estadoPagoEtiqueta: "Pagado completo",
          saldoPendiente: 0,
        }),
      ]),
    );
    renderConProveedores(<AgendaDePedidos />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando la agenda");
    const filas = await screen.findAllByRole("row");
    // La primera fila es el encabezado.
    expect(within(filas[1]).getByRole("link", { name: "N° 21" })).toHaveAttribute("href", "/panel/pedidos/p1");
    expect(within(filas[1]).getByText("05/12/2026 12:00 hs")).toBeInTheDocument();
    expect(within(filas[1]).getByRole("link", { name: "3751 40-1234" })).toHaveAttribute(
      "href",
      "tel:3751401234",
    );
    expect(within(filas[1]).getByText("Seña pagada")).toBeInTheDocument();
    expect(within(filas[1]).getByText(/20\.000/)).toBeInTheDocument();
    expect(within(filas[2]).getByText("Listo para retirar")).toBeInTheDocument();
    expect(within(filas[2]).getByText("Sin teléfono")).toBeInTheDocument();
    expect(ultimaUrl(simulado)).toBe("/api/pedidos/agenda");
  });

  it("marca la vista actual en la navegación de pedidos", async () => {
    simularRespuestas(respuesta([]));
    renderConProveedores(<AgendaDePedidos />);

    const navegacion = screen.getByRole("navigation", { name: "Vistas de pedidos" });
    expect(within(navegacion).getByRole("link", { name: "Agenda" })).toHaveAttribute("aria-current", "page");
    expect(within(navegacion).getByRole("link", { name: "Buscar pedido" })).toHaveAttribute(
      "href",
      "/panel/pedidos/buscar",
    );
  });

  it("sin pedidos activos lo dice con el mensaje de la agenda", async () => {
    simularRespuestas(respuesta([]));
    renderConProveedores(<AgendaDePedidos />);

    expect(await screen.findByText("No hay pedidos activos en este momento.")).toBeInTheDocument();
  });

  it("los filtros se mandan al servidor y, si no hay resultados, lo explica", async () => {
    const simulado = simularRespuestas(respuesta([pedido()]), respuesta([]), respuesta([]));
    renderConProveedores(<AgendaDePedidos />);
    await screen.findByRole("link", { name: "N° 21" });

    await userEvent.selectOptions(screen.getByLabelText("Estado"), "EnProduccion");
    await waitFor(() => expect(ultimaUrl(simulado)).toContain("estado=EnProduccion"));
    await userEvent.selectOptions(screen.getByLabelText("Tipo de pedido"), "MesaDulce");

    await waitFor(() => expect(ultimaUrl(simulado)).toContain("tipo=MesaDulce"));
    expect(ultimaUrl(simulado)).toContain("estado=EnProduccion");
    expect(await screen.findByText("No hay pedidos activos con esos filtros")).toBeInTheDocument();
  });

  it("un error del servidor en un filtro se muestra junto a ese filtro", async () => {
    simularRespuestas(
      respuesta([pedido()]),
      errorDelServidor(422, {
        codigo: "REGLA_DE_NEGOCIO",
        errores: { hasta: ['La fecha "hasta" no puede ser anterior a la fecha "desde".'] },
      }),
    );
    renderConProveedores(<AgendaDePedidos />);
    await screen.findByRole("link", { name: "N° 21" });

    await userEvent.type(screen.getByLabelText("Retiro hasta"), "2026-12-01");

    expect(await screen.findByText(/no puede ser anterior/)).toBeInTheDocument();
    expect(screen.getByLabelText("Retiro hasta")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Revisá los filtros marcados.")).toHaveAttribute("role", "alert");
  });

  it("si falla la carga, muestra el mensaje del servidor y deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["No pudimos cargar la agenda."] }),
      respuesta([pedido()]),
    );
    renderConProveedores(<AgendaDePedidos />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar la agenda.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("link", { name: "N° 21" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
