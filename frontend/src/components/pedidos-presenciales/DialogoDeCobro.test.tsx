import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { DialogoDeCobro } from "./DialogoDeCobro";

const estado = (cambios: Record<string, unknown> = {}) => ({
  pedidoId: "p1",
  numeroPedido: 12,
  estadoPedido: "Señado",
  montoTotal: 40000,
  montoAbonado: 20000,
  saldoPendiente: 20000,
  cobro: { tipo: "Saldo", etiqueta: "Saldo", monto: 20000 },
  motivoSinCobro: null,
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("DialogoDeCobro", () => {
  it("cobra el saldo en efectivo y muestra el vuelto que calculó el servidor", async () => {
    const fetchSimulado = simularRespuestas(
      { status: 200, cuerpo: estado() },
      {
        status: 201,
        cuerpo: {
          pagoId: "x",
          numeroPedido: 12,
          tipo: "Saldo",
          tipoEtiqueta: "Saldo",
          monto: 20000,
          medioPago: "Efectivo",
          montoRecibido: 25000,
          vuelto: 5000,
          comprobante: null,
          fechaHora: "2026-11-12T15:00:00.000Z",
          montoAbonado: 40000,
          saldoPendiente: 0,
          estadoPedido: "Señado",
        },
      },
    );
    renderConProveedores(<DialogoDeCobro pedidoId="p1" abierto alCerrar={vi.fn()} />);

    const dialogo = await screen.findByRole("dialog");
    expect(await within(dialogo).findByText("Saldo a cobrar")).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("radio", { name: "Efectivo" }));
    await userEvent.type(within(dialogo).getByLabelText(/^Dinero recibido/), "25000");
    await userEvent.click(within(dialogo).getByRole("button", { name: /Registrar cobro de/ }));

    expect(await within(dialogo).findByText("Vuelto")).toBeInTheDocument();
    expect(within(dialogo).getByText(/^\$\s5\.000$/)).toBeInTheDocument();
    expect(JSON.parse(fetchSimulado.mock.calls[1][1].body as string)).toEqual({
      medioPago: "Efectivo",
      montoRecibido: 25000,
      montoACobrar: 20000,
    });
  });

  it("al cobrar la seña recuerda que no se reintegra", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: estado({ estadoPedido: "Pendiente de seña", cobro: { tipo: "Sena", etiqueta: "Seña", monto: 20000 } }),
    });
    renderConProveedores(<DialogoDeCobro pedidoId="p1" abierto alCerrar={vi.fn()} />);
    expect(await screen.findByText(/la seña no se reintegra/)).toBeInTheDocument();
  });

  it("si no hay nada para cobrar explica por qué", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: estado({ cobro: null, motivoSinCobro: "El pedido ya está pagado por completo." }),
    });
    renderConProveedores(<DialogoDeCobro pedidoId="p1" abierto alCerrar={vi.fn()} />);
    expect(await screen.findByText("El pedido ya está pagado por completo.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Registrar cobro de/ })).not.toBeInTheDocument();
  });

  it("muestra el rechazo del servidor junto al campo", async () => {
    simularRespuestas(
      { status: 200, cuerpo: estado() },
      errorDelServidor(422, {
        errores: { montoRecibido: ["El dinero recibido no alcanza para cubrir el monto a cobrar."] },
      }),
    );
    renderConProveedores(<DialogoDeCobro pedidoId="p1" abierto alCerrar={vi.fn()} />);

    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(await within(dialogo).findByRole("radio", { name: "Efectivo" }));
    await userEvent.type(within(dialogo).getByLabelText(/^Dinero recibido/), "100");
    await userEvent.click(within(dialogo).getByRole("button", { name: /Registrar cobro de/ }));

    expect(
      await within(dialogo).findByText("El dinero recibido no alcanza para cubrir el monto a cobrar."),
    ).toBeInTheDocument();
  });
});
