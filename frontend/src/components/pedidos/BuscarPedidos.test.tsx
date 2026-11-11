import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { BuscarPedidos } from "./BuscarPedidos";

vi.mock("next/navigation", () => ({ usePathname: () => "/panel/pedidos/buscar" }));

const pedido = (cambios = {}) => ({
  id: "p1",
  numero: 21,
  cliente: "Rocío Pérez",
  telefono: "3751 40-1234",
  tipoPedido: "Torta",
  tipoPedidoEtiqueta: "Torta personalizada",
  canal: "Online",
  canalEtiqueta: "Tienda online",
  fechaRetiro: "2026-12-05T15:00:00.000Z",
  estado: "Entregado",
  estadoEtiqueta: "Entregado",
  montoTotal: 40000,
  ...cambios,
});

const pagina = (items: unknown[], total = items.length, numero = 1) => ({
  status: 200,
  cuerpo: { items, total, pagina: numero, limite: 15 },
});
const ultimaUrl = (simulado: ReturnType<typeof simularRespuestas>) =>
  String(simulado.mock.calls.at(-1)?.[0]);

afterEach(() => vi.unstubAllGlobals());

describe("BuscarPedidos", () => {
  it("muestra los pedidos activos e históricos con enlace a su detalle", async () => {
    simularRespuestas(pagina([pedido()]));
    renderConProveedores(<BuscarPedidos />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando pedidos");
    expect(await screen.findByRole("link", { name: "N° 21" })).toHaveAttribute("href", "/panel/pedidos/p1");
    expect(screen.getByText("Torta personalizada · Tienda online")).toBeInTheDocument();
    const tabla = screen.getByRole("table");
    expect(within(tabla).getByText("Entregado")).toBeInTheDocument();
    expect(within(tabla).getByText(/40\.000/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buscar pedido" })).toHaveAttribute("aria-current", "page");
  });

  it("manda al servidor lo que se escribe y, sin coincidencias, usa el mensaje del caso de uso", async () => {
    const simulado = simularRespuestas(pagina([pedido()]), pagina([]));
    renderConProveedores(<BuscarPedidos />);
    await screen.findByRole("link", { name: "N° 21" });

    await userEvent.type(
      screen.getByLabelText("Número de pedido, nombre o teléfono del cliente"),
      "3751 40",
    );

    expect(
      await screen.findByText("No se encontraron pedidos activos o históricos bajo esos criterios"),
    ).toBeInTheDocument();
    expect(ultimaUrl(simulado)).toContain("busqueda=3751+40");
    expect(ultimaUrl(simulado)).toContain("pagina=1");
  });

  it("el estado y las fechas se mandan al servidor", async () => {
    const simulado = simularRespuestas(pagina([pedido()]), pagina([pedido()]), pagina([pedido()]));
    renderConProveedores(<BuscarPedidos />);
    await screen.findByRole("link", { name: "N° 21" });

    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Cancelado");
    await waitFor(() => expect(ultimaUrl(simulado)).toContain("estado=Cancelado"));
    await userEvent.type(screen.getByLabelText("Retiro desde"), "2026-12-01");

    await waitFor(() => expect(ultimaUrl(simulado)).toContain("desde=2026-12-01"));
  });

  it("pagina con los totales que informa el servidor", async () => {
    const simulado = simularRespuestas(pagina([pedido()], 31), pagina([pedido()], 31, 2));
    renderConProveedores(<BuscarPedidos />);
    expect(await screen.findByText("Mostrando 1–15 de 31")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() => expect(ultimaUrl(simulado)).toContain("pagina=2"));
  });

  it("sin pedidos en el sistema y sin filtros lo dice", async () => {
    simularRespuestas(pagina([]));
    renderConProveedores(<BuscarPedidos />);

    expect(await screen.findByText("Todavía no hay pedidos registrados")).toBeInTheDocument();
  });

  it("si falla, muestra el mensaje del servidor y deja reintentar", async () => {
    simularRespuestas(
      errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["No pudimos buscar los pedidos."] }),
      pagina([pedido()]),
    );
    renderConProveedores(<BuscarPedidos />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos buscar los pedidos.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("link", { name: "N° 21" })).toBeInTheDocument();
  });
});
