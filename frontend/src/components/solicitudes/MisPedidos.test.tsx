import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { MisPedidos } from "./MisPedidos";

const solicitud = (cambios = {}) => ({
  tipo: "Solicitud",
  id: "s1",
  numero: 9,
  tipoEtiqueta: "Torta personalizada",
  fechaCompra: "2026-11-02T13:00:00.000Z",
  fechaRetiro: "2026-12-10T12:30:00.000Z",
  montoTotal: null,
  montoAbonado: 0,
  estado: "Pendiente",
  estadoEtiqueta: "Pendiente",
  mensaje:
    "En revisión por el negocio. Respuesta estimada antes del jueves, 12 de noviembre de 2026, 10:00 hs.",
  saldoPendiente: null,
  fechaLimiteCancelacion: null,
  sena: null,
  cancelacion: null,
  ...cambios,
});

const pedido = (cambios = {}) => ({
  tipo: "Pedido",
  id: "p1",
  numero: 21,
  tipoEtiqueta: "Torta personalizada",
  fechaCompra: "2026-11-02T13:00:00.000Z",
  fechaRetiro: "2026-12-05T12:00:00.000Z",
  montoTotal: 40000,
  montoAbonado: 0,
  estado: "PendienteDeSena",
  estadoEtiqueta: "Pendiente de seña",
  mensaje: "Confirmamos tu pedido. Pagá la seña de $ 20.000 antes del viernes.",
  saldoPendiente: 40000,
  fechaLimiteCancelacion: null,
  sena: {
    monto: 20000,
    fechaLimite: "2026-11-13T12:00:00.000Z",
    puedePagar: true,
    esperandoConfirmacion: false,
    aviso: "Si cancelás este pedido, la seña abonada no será reintegrada.",
  },
  cancelacion: { aviso: "Todavía no pagaste la seña, así que el pedido se cancela sin ningún cargo." },
  ...cambios,
});

const compra = (cambios = {}) => ({
  tipo: "Compra",
  id: "v1",
  numero: 132,
  tipoEtiqueta: "Compra estándar",
  fechaCompra: "2026-11-02T13:00:00.000Z",
  fechaRetiro: "2026-11-12T15:00:00.000Z",
  montoTotal: 6000,
  montoAbonado: 6000,
  estado: "PagadoPendienteDeRetiro",
  estadoEtiqueta: "Pagada, pendiente de retiro",
  mensaje: "Retirala en el local el jueves, 12 de noviembre de 2026, 12:00 hs.",
  saldoPendiente: null,
  fechaLimiteCancelacion: null,
  sena: null,
  cancelacion: null,
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("MisPedidos", () => {
  it("muestra la carga y después cada pedido con su estado, el retiro y los montos que informa el servidor", async () => {
    simularRespuestas({ status: 200, cuerpo: [compra(), solicitud()] });
    renderConProveedores(<MisPedidos />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando tus pedidos");
    expect(await screen.findByText("Compra estándar · N° 132")).toBeInTheDocument();
    expect(screen.getByText("Torta personalizada · N° 9")).toBeInTheDocument();
    expect(screen.getByText("Pagada, pendiente de retiro")).toBeInTheDocument();
    expect(screen.getByText(/Retirala en el local/)).toBeInTheDocument();
    expect(screen.getByText(/En revisión por el negocio/)).toBeInTheDocument();
    // Una solicitud sin confirmar todavía no tiene monto.
    expect(screen.getByText("A confirmar")).toBeInTheDocument();
    expect(screen.getAllByText(/\$\s?6\.000/)).toHaveLength(2);
    // El retiro se muestra en hora de Argentina (12:30 UTC = 09:30).
    expect(screen.getByText("10/12/2026 09:30 hs")).toBeInTheDocument();
  });

  it("respeta el orden que manda el servidor", async () => {
    simularRespuestas({ status: 200, cuerpo: [compra(), solicitud()] });
    renderConProveedores(<MisPedidos />);

    const filas = await screen.findAllByRole("listitem");

    expect(filas[0]).toHaveTextContent("Compra estándar");
    expect(filas[1]).toHaveTextContent("Torta personalizada");
  });

  it("muestra la fecha de compra y pide al servidor el orden elegido", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: [compra()] },
      { status: 200, cuerpo: [compra()] },
      { status: 200, cuerpo: [compra()] },
    );
    renderConProveedores(<MisPedidos />);

    expect(await screen.findByText("Comprado el")).toBeInTheDocument();
    expect(screen.getByText("02/11/2026 10:00 hs")).toBeInTheDocument();
    expect(String(simulado.mock.calls[0][0])).toMatch(/mis-pedidos\?orden=compra&sentido=reciente$/);

    await userEvent.selectOptions(screen.getByLabelText("Ordenar por"), "retiro");
    await userEvent.selectOptions(screen.getByLabelText("Mostrar primero"), "antiguo");

    await vi.waitFor(() => expect(simulado).toHaveBeenCalledTimes(3));
    expect(String(simulado.mock.calls[2][0])).toMatch(/mis-pedidos\?orden=retiro&sentido=antiguo$/);
  });

  it("cada fila lleva al detalle de su solicitud o de su compra", async () => {
    simularRespuestas({ status: 200, cuerpo: [compra(), solicitud()] });
    renderConProveedores(<MisPedidos />);

    const enlaces = await screen.findAllByRole("link");

    expect(enlaces[0]).toHaveAttribute("href", "/compra/v1");
    expect(enlaces[1]).toHaveAttribute("href", "/solicitud/s1");
  });

  it("un pedido confirmado lleva a su propia pantalla, no a la de una compra", async () => {
    simularRespuestas({ status: 200, cuerpo: [pedido()] });
    renderConProveedores(<MisPedidos />);

    const enlaces = await screen.findAllByRole("link");

    expect(enlaces[0]).toHaveAttribute("href", "/pedido/p1");
    expect(screen.getByText("Pendiente de seña")).toBeInTheDocument();
  });

  it("un pedido que espera la seña la ofrece pagar desde su fila, con el monto que calculó el servidor", async () => {
    simularRespuestas({ status: 200, cuerpo: [pedido()] });
    renderConProveedores(<MisPedidos />);

    const enlace = await screen.findByRole("link", { name: /Pagar la seña/ });

    expect(enlace).toHaveTextContent(/20\.000/);
    expect(enlace).toHaveAttribute("href", "/pedido/p1");
    expect(screen.getByText("Saldo a pagar al retirar")).toBeInTheDocument();
  });

  it("si la seña no se puede pagar ahora, no ofrece pagarla", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [pedido({ sena: { ...pedido().sena, puedePagar: false, esperandoConfirmacion: true } })],
    });
    renderConProveedores(<MisPedidos />);

    await screen.findByText("Torta personalizada · N° 21");

    expect(screen.queryByRole("link", { name: /Pagar la seña/ })).not.toBeInTheDocument();
  });

  it("un pedido señado informa hasta cuándo se puede cancelar", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        pedido({
          estado: "Senado",
          estadoEtiqueta: "Señado",
          montoAbonado: 20000,
          saldoPendiente: 20000,
          fechaLimiteCancelacion: "2026-11-12T12:00:00.000Z",
          sena: null,
          cancelacion: { aviso: "La seña de $ 20.000 que pagaste no será reintegrada." },
        }),
      ],
    });
    renderConProveedores(<MisPedidos />);

    expect(await screen.findByText("Podés cancelar hasta")).toBeInTheDocument();
    // En hora de Argentina (12:00 UTC = 09:00).
    expect(screen.getByText("12/11/2026 09:00 hs")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Pagar la seña/ })).not.toBeInTheDocument();
  });

  it("una solicitud vencida o rechazada explica lo que pasó", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        solicitud({
          estado: "Vencida",
          estadoEtiqueta: "Vencida",
          mensaje: "No pudimos responderla a tiempo.",
        }),
        solicitud({
          id: "s2",
          numero: 10,
          estado: "Rechazada",
          estadoEtiqueta: "Rechazada",
          mensaje: "Fecha ocupada. Probá con otra fecha",
        }),
      ],
    });
    renderConProveedores(<MisPedidos />);

    expect(await screen.findByText("No pudimos responderla a tiempo.")).toBeInTheDocument();
    expect(screen.getByText("Fecha ocupada. Probá con otra fecha")).toBeInTheDocument();
  });

  it("una solicitud vencida se puede reenviar desde su fila; una ya reenviada lleva a la nueva", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        solicitud({ estado: "Vencida", estadoEtiqueta: "Vencida", puedeReenviar: true }),
        solicitud({
          id: "s2",
          numero: 10,
          estado: "Vencida",
          estadoEtiqueta: "Vencida",
          puedeReenviar: false,
          reenviadaComo: { id: "s3", numero: 12 },
        }),
      ],
    });
    renderConProveedores(<MisPedidos />);

    expect(await screen.findByRole("link", { name: "Reenviar solicitud" })).toHaveAttribute(
      "href",
      "/solicitud/s1/reenviar",
    );
    expect(screen.getAllByRole("link", { name: "Reenviar solicitud" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Ver la solicitud N° 12" })).toHaveAttribute(
      "href",
      "/solicitud/s3",
    );
  });

  it("sin pedidos ni compras activas, lo dice y ofrece ir a la tienda", async () => {
    simularRespuestas({ status: 200, cuerpo: [] });
    renderConProveedores(<MisPedidos />);

    expect(
      await screen.findByText("No tenés pedidos ni compras activas en este momento."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver la tienda" })).toHaveAttribute("href", "/");
  });

  it("si falla, muestra el mensaje del servidor y deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, {
        erroresGenerales: ["No pudimos cargar tus pedidos."],
      }),
      { status: 200, cuerpo: [compra()] },
    );
    renderConProveedores(<MisPedidos />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar tus pedidos.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByText("Compra estándar · N° 132")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
