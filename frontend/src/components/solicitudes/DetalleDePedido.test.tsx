import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  errorDelServidor,
  renderConProveedores,
  simularRespuestas,
  volverConAtras,
} from "@/test/utilidades";
import { DetalleDePedido } from "./DetalleDePedido";

const AVISO = "Si cancelás este pedido, la seña abonada no será reintegrada.";

const sena = (cambios = {}) => ({
  monto: 20000,
  fechaLimite: "2026-11-13T12:00:00.000Z",
  puedePagar: true,
  esperandoConfirmacion: false,
  aviso: AVISO,
  ...cambios,
});

const AVISO_SIN_CARGO = "Todavía no pagaste la seña, así que el pedido se cancela sin ningún cargo.";
const AVISO_CON_SENA =
  "La seña de $ 20.000 que pagaste no será reintegrada. Para volver a pedirlo tendrías que hacer un pedido nuevo.";

const pedido = (cambios = {}) => ({
  tipo: "Pedido",
  id: "p1",
  numero: 21,
  tipoEtiqueta: "Torta personalizada",
  fechaRetiro: "2026-12-05T12:00:00.000Z",
  montoTotal: 40000,
  montoAbonado: 0,
  estado: "PendienteDeSena",
  estadoEtiqueta: "Pendiente de seña",
  mensaje: "Confirmamos tu pedido. Pagá la seña antes del viernes.",
  saldoPendiente: 40000,
  fechaLimiteCancelacion: null,
  sena: sena(),
  saldo: null,
  cancelacion: { aviso: AVISO_SIN_CARGO },
  ...cambios,
});

const senado = (cambios = {}) =>
  pedido({
    estado: "Senado",
    estadoEtiqueta: "Señado",
    montoAbonado: 20000,
    saldoPendiente: 20000,
    fechaLimiteCancelacion: "2026-11-12T12:00:00.000Z",
    mensaje: `Recibimos tu seña. ${AVISO}`,
    sena: null,
    cancelacion: { aviso: AVISO_CON_SENA },
    ...cambios,
  });

/** Un pedido listo para retirar al que le queda el saldo. */
const listo = (cambios = {}) =>
  senado({
    estado: "ListoParaEntrega",
    estadoEtiqueta: "Listo para entrega",
    mensaje: "Tu pedido está listo. Podés pagar el saldo de $ 20.000 online o al retirarlo en el local.",
    fechaLimiteCancelacion: null,
    cancelacion: null,
    saldo: { monto: 20000, puedePagar: true, esperandoConfirmacion: false },
    ...cambios,
  });

const respuesta = (cuerpo: unknown) => ({ status: 200, cuerpo });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("DetalleDePedido", () => {
  it("muestra la carga y después el pedido con los montos y el retiro que informa el servidor", async () => {
    simularRespuestas(respuesta(pedido()));
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando tu pedido");
    expect(await screen.findByRole("heading", { name: "Pedido N° 21" })).toBeInTheDocument();
    expect(screen.getByText("Pendiente de seña")).toBeInTheDocument();
    expect(screen.getByText("Confirmamos tu pedido. Pagá la seña antes del viernes.")).toBeInTheDocument();
    // El total y el saldo: todavía no se pagó nada.
    expect(screen.getAllByText(/40\.000/, { selector: "dd" })).toHaveLength(2);
    // El retiro se muestra en hora de Argentina (12:00 UTC = 09:00).
    expect(screen.getByText("05/12/2026 09:00 hs")).toBeInTheDocument();
  });

  it("un pedido que espera la seña la muestra con su plazo y el aviso de que no se reintegra", async () => {
    simularRespuestas(respuesta(pedido()));
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByRole("heading", { name: "Seña para reservar tu pedido" })).toBeInTheDocument();
    expect(screen.getByText(AVISO)).toBeInTheDocument();
    expect(screen.getByText(/Hasta el 13\/11\/2026 09:00 hs/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pagar la seña" })).toBeEnabled();
  });

  it("antes de ir a pagar pide confirmar, con el aviso a la vista, y recién entonces inicia el pago", async () => {
    const irAPagar = vi.fn();
    const simulado = simularRespuestas(
      respuesta(pedido()),
      respuesta({
        pedidoId: "p1",
        numeroPedido: 21,
        montoSena: 20000,
        urlPago: "https://mercadopago.example/checkout/sena",
      }),
    );
    renderConProveedores(<DetalleDePedido id="p1" alRedirigir={irAPagar} />);
    await userEvent.click(await screen.findByRole("button", { name: "Pagar la seña" }));

    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText(AVISO)).toBeInTheDocument();
    // Todavía no se pidió nada al servidor: solo se leyó el pedido.
    expect(simulado).toHaveBeenCalledTimes(1);
    expect(irAPagar).not.toHaveBeenCalled();

    await userEvent.click(within(dialogo).getByRole("button", { name: "Entiendo, ir a pagar" }));

    await vi.waitFor(() => expect(irAPagar).toHaveBeenCalledWith("https://mercadopago.example/checkout/sena"));
    expect(simulado.mock.calls[1][0]).toBe("/api/pagos-online/pedidos/p1/sena");
    expect(simulado.mock.calls[1][1].method).toBe("POST");
  });

  it("si el servidor rechaza el pago, muestra el motivo y no redirige", async () => {
    const irAPagar = vi.fn();
    simularRespuestas(
      respuesta(pedido()),
      errorDelServidor(409, {
        codigo: "CONFLICTO",
        erroresGenerales: ["El plazo para pagar la seña ya venció."],
      }),
      respuesta(pedido({ sena: sena({ puedePagar: false }) })),
    );
    renderConProveedores(<DetalleDePedido id="p1" alRedirigir={irAPagar} />);
    await userEvent.click(await screen.findByRole("button", { name: "Pagar la seña" }));

    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Entiendo, ir a pagar" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(
      "El plazo para pagar la seña ya venció.",
    );
    expect(irAPagar).not.toHaveBeenCalled();
  });

  it('si vuelve de MercadoPago con "atrás" sin pagar la seña, nada queda trabado y se vuelve a leer el pedido', async () => {
    const irAPagar = vi.fn();
    const urlPago = respuesta({
      pedidoId: "p1",
      numeroPedido: 21,
      montoSena: 20000,
      urlPago: "https://mercadopago.example/checkout/sena",
    });
    const simulado = simularRespuestas(respuesta(pedido()), urlPago, respuesta(pedido()), urlPago);
    renderConProveedores(<DetalleDePedido id="p1" alRedirigir={irAPagar} />);
    await userEvent.click(await screen.findByRole("button", { name: "Pagar la seña" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Entiendo, ir a pagar" }));
    await vi.waitFor(() => expect(irAPagar).toHaveBeenCalledTimes(1));
    expect(within(dialogo).getByRole("button", { name: "Volver" })).toBeDisabled();

    volverConAtras();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await vi.waitFor(() => expect(simulado).toHaveBeenCalledTimes(3));
    expect(simulado.mock.calls[2][0]).toBe("/api/mis-pedidos/pedidos/p1");
    await userEvent.click(screen.getByRole("button", { name: "Pagar la seña" }));
    const otraVez = await screen.findByRole("dialog");
    expect(within(otraVez).getByRole("button", { name: "Volver" })).toBeEnabled();
    await userEvent.click(within(otraVez).getByRole("button", { name: "Entiendo, ir a pagar" }));
    await vi.waitFor(() => expect(irAPagar).toHaveBeenCalledTimes(2));
  });

  it("el cliente puede volver atrás sin pagar", async () => {
    const simulado = simularRespuestas(respuesta(pedido()));
    renderConProveedores(<DetalleDePedido id="p1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Pagar la seña" }));

    await userEvent.click(await screen.findByRole("button", { name: "Volver" }));

    expect(simulado).toHaveBeenCalledTimes(1);
  });

  it("si el plazo de la seña venció, no deja pagarla y lo explica", async () => {
    simularRespuestas(respuesta(pedido({ sena: sena({ puedePagar: false }) })));
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByText(/El plazo para pagar la seña venció/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar la seña" })).not.toBeInTheDocument();
  });

  it("mientras espera la confirmación pide al servidor que verifique el pago y se actualiza cuando se acredita", async () => {
    const simulado = simularRespuestas(
      respuesta(pedido({ sena: sena({ puedePagar: false, esperandoConfirmacion: true }) })),
      respuesta(undefined),
      respuesta(senado()),
    );
    renderConProveedores(<DetalleDePedido id="p1" />);

    // En la primera vuelta ya se acreditó: no hace falta esperar a la notificación.
    expect(await screen.findByText("Señado")).toBeInTheDocument();
    expect(simulado.mock.calls[1][0]).toBe("/api/pagos-online/pedidos/p1/verificar-pago");
    expect(simulado.mock.calls[1][1].method).toBe("POST");
    expect(screen.queryByText(/esperando la confirmación/)).not.toBeInTheDocument();
  });

  it("si la verificación falla, sigue mostrando la espera sin un error", async () => {
    simularRespuestas(
      respuesta(pedido({ sena: sena({ puedePagar: false, esperandoConfirmacion: true }) })),
      errorDelServidor(503, { erroresGenerales: ["No pudimos comunicarnos con MercadoPago."] }),
    );
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByText(/esperando la confirmación de tu pago/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("un pedido señado confirma lo abonado, el saldo y hasta cuándo se puede cancelar, sin ofrecer pagar la seña", async () => {
    simularRespuestas(respuesta(senado()));
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByText("Señado")).toBeInTheDocument();
    expect(screen.getByText(/Recibimos tu seña/)).toBeInTheDocument();
    expect(screen.getByText("Saldo a pagar al retirar")).toBeInTheDocument();
    expect(screen.getByText("12/11/2026 09:00 hs")).toBeInTheDocument();
    expect(screen.getAllByText(/no será reintegrada/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Pagar la seña" })).not.toBeInTheDocument();
  });

  describe("saldo de un pedido listo", () => {
    it("ofrece pagar el saldo online, pide confirmar el monto y recién entonces va a MercadoPago", async () => {
      const simulado = simularRespuestas(respuesta(listo()), {
        status: 200,
        cuerpo: { pedidoId: "p1", numeroPedido: 21, montoSaldo: 20000, urlPago: "https://mp.test/saldo" },
      });
      const redirigir = vi.fn();
      renderConProveedores(<DetalleDePedido id="p1" alRedirigir={redirigir} />);

      expect(await screen.findByRole("heading", { name: "Saldo para retirar tu pedido" })).toBeInTheDocument();
      expect(screen.getByText(/al retirarlo en el local \(efectivo, transferencia o QR\)/)).toBeInTheDocument();
      // No se ofrece pagar la seña ni cancelar.
      expect(screen.queryByRole("button", { name: "Pagar la seña" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Cancelar pedido" })).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: "Pagar el saldo" }));
      const dialogo = await screen.findByRole("dialog", { name: "Antes de pagar el saldo" });
      expect(dialogo).toHaveTextContent(/20\.000/);
      expect(simulado).toHaveBeenCalledTimes(1);
      await userEvent.click(within(dialogo).getByRole("button", { name: "Ir a pagar" }));

      await vi.waitFor(() => expect(redirigir).toHaveBeenCalledWith("https://mp.test/saldo"));
      expect(simulado.mock.calls[1][0]).toBe("/api/pagos-online/pedidos/p1/saldo");
      expect(simulado.mock.calls[1][1].method).toBe("POST");
    });

    it('si vuelve de MercadoPago con "atrás" sin pagar el saldo, puede volver a intentarlo', async () => {
      const urlPago = {
        status: 200,
        cuerpo: { pedidoId: "p1", numeroPedido: 21, montoSaldo: 20000, urlPago: "https://mp.test/saldo" },
      };
      simularRespuestas(respuesta(listo()), urlPago, respuesta(listo()));
      const redirigir = vi.fn();
      renderConProveedores(<DetalleDePedido id="p1" alRedirigir={redirigir} />);
      await userEvent.click(await screen.findByRole("button", { name: "Pagar el saldo" }));
      const dialogo = await screen.findByRole("dialog", { name: "Antes de pagar el saldo" });
      await userEvent.click(within(dialogo).getByRole("button", { name: "Ir a pagar" }));
      await vi.waitFor(() => expect(redirigir).toHaveBeenCalledTimes(1));
      expect(within(dialogo).getByRole("button", { name: "Volver" })).toBeDisabled();

      volverConAtras();

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Pagar el saldo" }));
      const otraVez = await screen.findByRole("dialog", { name: "Antes de pagar el saldo" });
      expect(within(otraVez).getByRole("button", { name: "Volver" })).toBeEnabled();
      expect(within(otraVez).getByRole("button", { name: "Ir a pagar" })).toBeEnabled();
    });

    it("si el servidor no deja pagarlo, muestra el motivo y no redirige", async () => {
      simularRespuestas(
        respuesta(listo()),
        errorDelServidor(503, { erroresGenerales: ["No pudimos comunicarnos con MercadoPago."] }),
        respuesta(listo()),
      );
      const redirigir = vi.fn();
      renderConProveedores(<DetalleDePedido id="p1" alRedirigir={redirigir} />);

      await userEvent.click(await screen.findByRole("button", { name: "Pagar el saldo" }));
      const dialogo = await screen.findByRole("dialog", { name: "Antes de pagar el saldo" });
      await userEvent.click(within(dialogo).getByRole("button", { name: "Ir a pagar" }));

      expect(await within(dialogo).findByText("No pudimos comunicarnos con MercadoPago.")).toBeInTheDocument();
      expect(redirigir).not.toHaveBeenCalled();
    });

    it("mientras se confirma el pago del saldo, espera y verifica con el servidor", async () => {
      const simulado = simularRespuestas(
        respuesta(listo({ saldo: { monto: 20000, puedePagar: false, esperandoConfirmacion: true } })),
        respuesta(undefined),
        respuesta(
          listo({
            saldo: null,
            saldoPendiente: 0,
            montoAbonado: 40000,
            mensaje: "Tu pedido está listo y ya está pago. Retiralo en el local.",
          }),
        ),
      );
      renderConProveedores(<DetalleDePedido id="p1" />);

      expect(await screen.findByText("Tu pedido está listo y ya está pago. Retiralo en el local.")).toBeInTheDocument();
      expect(simulado.mock.calls[1][0]).toBe("/api/pagos-online/pedidos/p1/verificar-pago");
      expect(screen.queryByRole("heading", { name: "Saldo para retirar tu pedido" })).toBeNull();
    });
  });

  it("un pedido entregado muestra qué se pidió y no ofrece cancelar, pagar ni un saldo en cero", async () => {
    simularRespuestas(
      respuesta(
        senado({
          estado: "Entregado",
          estadoEtiqueta: "Entregado",
          descripcion: "Torta de crema, 2,5 kg, vainilla con frutos rojos · sin mesa dulce",
          montoAbonado: 40000,
          saldoPendiente: 0,
          fechaLimiteCancelacion: null,
          cancelacion: null,
          mensaje: null,
        }),
      ),
    );
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(
      await screen.findByText("Torta de crema, 2,5 kg, vainilla con frutos rojos · sin mesa dulce"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Podés cancelar hasta")).toBeNull();
    expect(screen.queryByText("Saldo a pagar al retirar")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar pedido" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Pagar/ })).toBeNull();
  });

  it("un pedido cancelado muestra el motivo y no ofrece pagar ni cancelar", async () => {
    simularRespuestas(
      respuesta(
        pedido({
          estado: "Cancelado",
          estadoEtiqueta: "Cancelado",
          mensaje: "No se pagó la seña a tiempo.",
          saldoPendiente: 40000,
          sena: null,
          cancelacion: null,
        }),
      ),
    );
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByText("No se pagó la seña a tiempo.")).toBeInTheDocument();
    expect(screen.queryByText("Saldo a pagar al retirar")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pagar la seña" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancelar pedido" })).not.toBeInTheDocument();
  });

  it("un pedido que no existe no ofrece reintentar", async () => {
    simularRespuestas(
      errorDelServidor(404, { codigo: "NO_ENCONTRADO", erroresGenerales: ["No encontramos ese pedido."] }),
    );
    renderConProveedores(<DetalleDePedido id="otro" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No encontramos ese pedido.");
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
  });

  it("si falla la carga, muestra el mensaje del servidor y deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { erroresGenerales: ["No pudimos cargar tu pedido."] }),
      respuesta(pedido()),
    );
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar tu pedido.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("heading", { name: "Pedido N° 21" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });

  describe("cancelar el pedido antes de pagar", () => {
    it("ofrece cancelar y pide confirmar, explicando que no hay cargo", async () => {
      const simulado = simularRespuestas(respuesta(pedido()));
      renderConProveedores(<DetalleDePedido id="p1" />);

      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));

      const dialogo = await screen.findByRole("dialog");
      expect(within(dialogo).getByText(/sin ningún cargo/)).toBeInTheDocument();
      // Todavía no se pidió nada al servidor: solo se leyó el pedido.
      expect(simulado).toHaveBeenCalledTimes(1);
    });

    it("al confirmar cancela y muestra el pedido cancelado con su motivo", async () => {
      const simulado = simularRespuestas(
        respuesta(pedido()),
        respuesta(
          pedido({
            estado: "Cancelado",
            estadoEtiqueta: "Cancelado",
            mensaje: "El cliente canceló el pedido antes de pagar la seña.",
            sena: null,
            cancelacion: null,
          }),
        ),
      );
      renderConProveedores(<DetalleDePedido id="p1" />);
      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));
      const dialogo = await screen.findByRole("dialog");

      await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, cancelar el pedido" }));

      expect(await screen.findByText("El cliente canceló el pedido antes de pagar la seña.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Pagar la seña" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Cancelar pedido" })).not.toBeInTheDocument();
      expect(simulado.mock.calls[1][0]).toBe("/api/mis-pedidos/pedidos/p1/cancelar");
      expect(simulado.mock.calls[1][1].method).toBe("POST");
      // Confirma lo que vio: el servidor no cancela si el pedido cambió de estado mientras tanto.
      expect(JSON.parse(simulado.mock.calls[1][1].body)).toEqual({ estadoVisto: "PendienteDeSena" });
    });

    it("volver atrás no cancela nada", async () => {
      const simulado = simularRespuestas(respuesta(pedido()));
      renderConProveedores(<DetalleDePedido id="p1" />);
      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));

      await userEvent.click(await screen.findByRole("button", { name: "No, volver" }));

      expect(simulado).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button", { name: "Pagar la seña" })).toBeInTheDocument();
    });

    it("si el servidor no deja cancelar, muestra el motivo en el diálogo", async () => {
      simularRespuestas(
        respuesta(pedido()),
        errorDelServidor(409, {
          codigo: "REGLA_DE_NEGOCIO",
          erroresGenerales: ["Este pedido ya no espera la seña, así que no se puede cancelar desde acá."],
        }),
        respuesta(senado()),
      );
      renderConProveedores(<DetalleDePedido id="p1" />);
      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));
      const dialogo = await screen.findByRole("dialog");

      await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, cancelar el pedido" }));

      expect(await within(dialogo).findByRole("alert")).toHaveTextContent("ya no espera la seña");
    });

    it("mientras espera la confirmación de un pago también se puede cancelar", async () => {
      simularRespuestas(
        respuesta(pedido({ sena: sena({ puedePagar: false, esperandoConfirmacion: true }) })),
        errorDelServidor(503, { erroresGenerales: ["No pudimos comunicarnos con MercadoPago."] }),
      );
      renderConProveedores(<DetalleDePedido id="p1" />);

      expect(await screen.findByRole("button", { name: "Cancelar pedido" })).toBeInTheDocument();
    });

    it("si el servidor no lo permite (venció el plazo o ya está en producción), no ofrece cancelar", async () => {
      simularRespuestas(respuesta(senado({ cancelacion: null })));
      renderConProveedores(<DetalleDePedido id="p1" />);

      await screen.findByText("Señado");

      expect(screen.queryByRole("button", { name: "Cancelar pedido" })).not.toBeInTheDocument();
    });
  });

  describe("cancelar un pedido ya señado", () => {
    it("ofrece cancelar con el aviso del servidor de que la seña no se reintegra", async () => {
      simularRespuestas(respuesta(senado()));
      renderConProveedores(<DetalleDePedido id="p1" />);

      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));

      const dialogo = await screen.findByRole("dialog");
      expect(within(dialogo).getByText(AVISO_CON_SENA)).toBeInTheDocument();
    });

    it("al confirmar manda el estado señado y muestra el pedido cancelado, con la seña como abonada", async () => {
      const simulado = simularRespuestas(
        respuesta(senado()),
        respuesta(
          senado({
            estado: "Cancelado",
            estadoEtiqueta: "Cancelado",
            mensaje: "El cliente canceló el pedido. La seña no se reintegra.",
            cancelacion: null,
          }),
        ),
      );
      renderConProveedores(<DetalleDePedido id="p1" />);
      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));
      const dialogo = await screen.findByRole("dialog");

      await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, cancelar el pedido" }));

      expect(await screen.findByText("El cliente canceló el pedido. La seña no se reintegra.")).toBeInTheDocument();
      expect(JSON.parse(simulado.mock.calls[1][1].body)).toEqual({ estadoVisto: "Senado" });
      expect(screen.queryByRole("button", { name: "Cancelar pedido" })).not.toBeInTheDocument();
    });

    it("si venció el plazo mientras miraba, muestra el motivo del servidor", async () => {
      simularRespuestas(
        respuesta(senado()),
        errorDelServidor(409, {
          codigo: "REGLA_DE_NEGOCIO",
          erroresGenerales: ["Ya pasó el plazo para cancelar este pedido."],
        }),
        respuesta(senado({ cancelacion: null })),
      );
      renderConProveedores(<DetalleDePedido id="p1" />);
      await userEvent.click(await screen.findByRole("button", { name: "Cancelar pedido" }));
      const dialogo = await screen.findByRole("dialog");

      await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, cancelar el pedido" }));

      expect(await within(dialogo).findByRole("alert")).toHaveTextContent("Ya pasó el plazo");
    });
  });
});
