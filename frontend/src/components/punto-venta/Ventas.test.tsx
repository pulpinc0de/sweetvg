import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { Ventas } from "./Ventas";

const pagina = (items: unknown[]) => ({ items, total: items.length, pagina: 1, limite: 15 });

const venta = {
  id: "v1",
  numeroVenta: 1006,
  fechaHora: "2026-11-13T15:15:00.000Z",
  cliente: "Maria Perez",
  total: 7200,
  medioPago: "Efectivo",
  estado: "Activa",
  canalOrigen: "Presencial",
};

const cobros = [
  {
    id: "c2",
    fechaHora: "2026-11-20T16:17:00.000Z",
    pedidoId: "p1",
    numeroPedido: 4609,
    cliente: "Maria Perez",
    concepto: "Saldo",
    conceptoEtiqueta: "Saldo",
    medioPago: "Efectivo",
    monto: 21500,
  },
  {
    id: "c1",
    fechaHora: "2026-11-20T16:16:00.000Z",
    pedidoId: "p1",
    numeroPedido: 4609,
    cliente: "Maria Perez",
    concepto: "Sena",
    conceptoEtiqueta: "Seña",
    medioPago: "Billetera virtual",
    monto: 21500,
  },
];

/** Responde según la dirección: las ventas y los cobros de pedidos se piden por separado. */
function simularServidor(cuerpoCobros: unknown = pagina(cobros)) {
  const simulado = vi.fn((url: string) =>
    Promise.resolve(
      new Response(JSON.stringify(url.includes("/cobros-de-pedidos") ? cuerpoCobros : pagina([venta])), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ),
  );
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => vi.unstubAllGlobals());

describe("Ventas", () => {
  it("empieza mostrando las ventas, y los cobros de pedidos se ven con el selector", async () => {
    const simulado = simularServidor();
    renderConProveedores(<Ventas />);

    expect(await screen.findByRole("link", { name: "N° 1006" })).toHaveAttribute("href", "/panel/ventas/v1");
    expect(screen.getByRole("button", { name: "Ventas y compras online" })).toHaveAttribute("aria-pressed", "true");
    expect(simulado.mock.calls.some(([url]) => String(url).includes("/cobros-de-pedidos"))).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Cobros de pedidos" }));

    const filas = await screen.findAllByRole("row");
    // El encabezado y los dos cobros, del más reciente al más antiguo, como los manda el servidor.
    expect(filas).toHaveLength(3);
    expect(within(filas[1]).getByRole("link", { name: "N° 4609" })).toHaveAttribute("href", "/panel/pedidos/p1");
    expect(filas[1]).toHaveTextContent("Saldo");
    expect(filas[1]).toHaveTextContent("Efectivo");
    expect(filas[2]).toHaveTextContent("Seña");
    expect(filas[2]).toHaveTextContent("Billetera virtual");
    expect(filas[2]).toHaveTextContent(/21\.500/);
    expect(screen.getByRole("button", { name: "Cobros de pedidos" })).toHaveAttribute("aria-pressed", "true");
  });

  it("filtra los cobros por concepto en el servidor", async () => {
    const simulado = simularServidor();
    renderConProveedores(<Ventas />);
    await userEvent.click(await screen.findByRole("button", { name: "Cobros de pedidos" }));
    await screen.findAllByRole("row");

    await userEvent.selectOptions(screen.getByLabelText("Concepto"), "Sena");

    await vi.waitFor(() =>
      expect(simulado.mock.calls.some(([url]) => /cobros-de-pedidos\?.*concepto=Sena/.test(String(url)))).toBe(true),
    );
  });

  it("sin cobros todavía, lo dice", async () => {
    simularServidor(pagina([]));
    renderConProveedores(<Ventas />);
    await userEvent.click(await screen.findByRole("button", { name: "Cobros de pedidos" }));

    expect(await screen.findByText("Todavía no hay cobros de pedidos")).toBeInTheDocument();
  });
});
