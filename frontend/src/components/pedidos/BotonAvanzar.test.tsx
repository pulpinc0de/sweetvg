import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { BotonAvanzar } from "./BotonAvanzar";

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

/** Responde según la ruta y el método. */
function simularApi() {
  const simulado = vi.fn<(url: string, opciones?: RequestInit) => Promise<Response>>((url, opciones) => {
    if (url.endsWith("/avanzar")) return Promise.resolve(json(200, { id: "p1" }));
    if (url.endsWith("/cobro") && opciones?.method === "POST") {
      return Promise.resolve(
        json(201, {
          pagoId: "x",
          numeroPedido: 7,
          tipo: "Saldo",
          tipoEtiqueta: "Saldo",
          monto: 20000,
          medioPago: "Transferencia",
          montoRecibido: null,
          vuelto: 0,
          comprobante: null,
          fechaHora: "2026-11-12T15:00:00.000Z",
          montoAbonado: 40000,
          saldoPendiente: 0,
          estadoPedido: "Listo para retirar",
        }),
      );
    }
    if (url.endsWith("/cobro")) {
      return Promise.resolve(
        json(200, {
          pedidoId: "p1",
          numeroPedido: 7,
          estadoPedido: "Listo para retirar",
          montoTotal: 40000,
          montoAbonado: 20000,
          saldoPendiente: 20000,
          cobro: { tipo: "Saldo", etiqueta: "Saldo", monto: 20000 },
          motivoSinCobro: null,
        }),
      );
    }
    return Promise.resolve(json(404, {}));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => vi.unstubAllGlobals());

describe("BotonAvanzar", () => {
  it("pide confirmación antes de iniciar la producción y avisa al terminar", async () => {
    const fetchSimulado = simularApi();
    const alAvanzar = vi.fn();
    renderConProveedores(
      <BotonAvanzar
        pedido={{
          id: "p1",
          numero: 7,
          estado: "Senado",
          siguienteEstado: { estado: "EnProduccion", accion: "Iniciar producción" },
          saldoPendiente: 20000,
        }}
        alAvanzar={alAvanzar}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Iniciar producción" }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("Desde ahora el pedido ya no se puede cancelar.")).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Iniciar producción" }));

    await vi.waitFor(() => expect(alAvanzar).toHaveBeenCalledWith("El pedido entró en producción."));
    const llamada = fetchSimulado.mock.calls.find(([url]) => url.endsWith("/avanzar"));
    expect(JSON.parse(llamada?.[1]?.body as string)).toEqual({ estadoVisto: "Senado" });
  });

  it("para entregar con saldo, primero cobra el saldo y después confirma la entrega", async () => {
    const fetchSimulado = simularApi();
    const alAvanzar = vi.fn();
    renderConProveedores(
      <BotonAvanzar
        pedido={{
          id: "p1",
          numero: 7,
          estado: "ListoParaEntrega",
          siguienteEstado: { estado: "Entregado", accion: "Confirmar entrega" },
          saldoPendiente: 20000,
        }}
        alAvanzar={alAvanzar}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Confirmar entrega" }));
    let dialogo = await screen.findByRole("dialog");
    expect(await within(dialogo).findByText("Saldo a cobrar")).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("radio", { name: "Transferencia" }));
    await userEvent.click(within(dialogo).getByRole("button", { name: /Registrar cobro de/ }));
    await userEvent.click(await within(dialogo).findByRole("button", { name: "Listo" }));

    dialogo = await screen.findByRole("dialog", { name: /¿Confirmar que se entregó el pedido N° 7\?/ });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar entrega" }));

    await vi.waitFor(() => expect(alAvanzar).toHaveBeenCalledWith("El pedido se entregó."));
    expect(fetchSimulado.mock.calls.some(([url]) => url.endsWith("/avanzar"))).toBe(true);
  });

  it("sin próximo paso no muestra nada", () => {
    renderConProveedores(
      <BotonAvanzar pedido={{ id: "p1", numero: 7, estado: "Entregado", siguienteEstado: null, saldoPendiente: 0 }} />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
