import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { ResultadoCompra } from "./ResultadoCompra";

const compra = (cambios = {}) => ({
  id: "v1",
  numeroVenta: 12,
  estado: "PagadoPendienteDeRetiro",
  montoTotal: 30000,
  fechaHora: "2026-11-02T13:00:00.000Z",
  fechaHoraRetiro: "2026-11-03T12:30:00.000Z",
  items: [
    { nombre: "Chocotorta", presentacion: "Porción", cantidad: 2, precioUnitario: 3000, subtotal: 6000 },
    { nombre: "Tarta de Limón", presentacion: "Entera", cantidad: 1, precioUnitario: 24000, subtotal: 24000 },
  ],
  pago: { estado: "Completado", medio: "Billetera virtual" },
  confirmacionPendienteHasta: null,
  esperandoConfirmacion: false,
  ...cambios,
});

const respuesta = (cuerpo: unknown) => ({ status: 200, cuerpo });

const pendiente = (cambios = {}) =>
  compra({
    estado: "PendienteDePago",
    pago: { estado: "PendienteConfirmacion", medio: "Billetera virtual" },
    confirmacionPendienteHasta: "2026-11-02T13:15:00.000Z",
    esperandoConfirmacion: true,
    ...cambios,
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ResultadoCompra", () => {
  it("muestra la carga y después el comprobante con todo lo que calculó el servidor", async () => {
    simularRespuestas(respuesta(compra()));
    renderConProveedores(<ResultadoCompra id="v1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando tu compra");
    expect(await screen.findByRole("heading", { name: "¡Tu pago se confirmó!" })).toBeInTheDocument();

    expect(screen.getByText(/Compra N° 12/)).toBeInTheDocument();
    const tabla = screen.getByRole("table");
    expect(within(tabla).getByText("Chocotorta")).toBeInTheDocument();
    expect(within(tabla).getByText(/6\.000/)).toBeInTheDocument();
    expect(within(tabla).getByText(/30\.000/)).toBeInTheDocument();
    expect(screen.getByText("Billetera virtual")).toBeInTheDocument();
    // La hora de retiro se muestra en hora de Argentina (12:30 UTC = 09:30).
    expect(screen.getByText("03/11/2026 09:30 hs")).toBeInTheDocument();
    expect(screen.getByText(/no hacemos envíos/)).toBeInTheDocument();
    expect(
      screen.getByText("Al retirar, mostrá esta página o el correo que te enviamos, o decí tu número de compra: N° 12."),
    ).toBeInTheDocument();
  });

  it("una compra ya retirada muestra su comprobante, sin el aviso de retiro, y ofrece volver al historial", async () => {
    simularRespuestas(
      respuesta(compra({ estado: "Retirada", fechaHoraRetiroEfectivo: "2026-11-03T13:32:00.000Z" })),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);

    expect(await screen.findByRole("heading", { name: "Compra retirada" })).toBeInTheDocument();
    // Cuándo la retiró de verdad, junto al retiro que había elegido.
    expect(screen.getByText("Retirada el")).toBeInTheDocument();
    expect(screen.getByText("03/11/2026 10:32 hs")).toBeInTheDocument();
    expect(screen.getByText("Retiro elegido")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText(/no hacemos envíos/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver al historial" })).toHaveAttribute(
      "href",
      "/cuenta/historial",
    );
  });

  it("mientras espera la confirmación lo explica y vuelve a preguntar solo hasta que se confirma", async () => {
    // Cada vuelta de espera lee la compra y le pide al servidor que consulte el pago.
    const simulado = simularRespuestas(
      respuesta(pendiente()),
      respuesta(pendiente()),
      respuesta(pendiente()),
      respuesta(compra()),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);

    expect(await screen.findByText(/esperando la confirmación de tu pago/)).toBeInTheDocument();
    expect(screen.getByText(/No cierres esta página/)).toBeInTheDocument();

    // Pasados unos segundos, la pantalla consulta de nuevo y encuentra el pago confirmado.
    expect(await screen.findByRole("heading", { name: "¡Tu pago se confirmó!" }, { timeout: 8000 })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(4);
  }, 15_000);

  it("no espera la notificación: apenas ve que el pago está pendiente le pide al servidor que lo verifique", async () => {
    const simulado = simularRespuestas(respuesta(pendiente()), respuesta(compra()));
    renderConProveedores(<ResultadoCompra id="v1" />);

    // Se confirma en la primera vuelta, sin esperar los segundos entre consultas.
    expect(await screen.findByRole("heading", { name: "¡Tu pago se confirmó!" })).toBeInTheDocument();
    expect(simulado.mock.calls[1][0]).toBe("/api/compras/v1/verificar-pago");
    expect(simulado.mock.calls[1][1].method).toBe("POST");
  });

  it("si la verificación falla (por ejemplo, MercadoPago no responde), sigue esperando sin mostrar un error", async () => {
    simularRespuestas(
      respuesta(pendiente()),
      errorDelServidor(503, { erroresGenerales: ["No pudimos comunicarnos con MercadoPago."] }),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);

    expect(await screen.findByText(/esperando la confirmación de tu pago/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("pasado el tiempo de espera ofrece verificar el pago o volver al carrito", async () => {
    simularRespuestas(respuesta(pendiente({ esperandoConfirmacion: false })));
    renderConProveedores(<ResultadoCompra id="v1" />);

    expect(await screen.findByRole("heading", { name: "Todavía no recibimos la confirmación" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver al carrito" })).toHaveAttribute("href", "/carrito");
    expect(screen.getByRole("button", { name: "Verificar el pago" })).toBeEnabled();
  });

  it("verificar el pago le pregunta al servidor y, si se acreditó, muestra el comprobante", async () => {
    const simulado = simularRespuestas(
      respuesta(pendiente({ esperandoConfirmacion: false })),
      respuesta(compra()),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);
    await screen.findByRole("heading", { name: "Todavía no recibimos la confirmación" });

    await userEvent.click(screen.getByRole("button", { name: "Verificar el pago" }));

    expect(await screen.findByRole("heading", { name: "¡Tu pago se confirmó!" })).toBeInTheDocument();
    expect(simulado.mock.calls[1][0]).toBe("/api/compras/v1/verificar-pago");
    expect(simulado.mock.calls[1][1].method).toBe("POST");
  });

  it("si al verificar todavía no hay novedades, lo dice sin dar por pagado nada", async () => {
    simularRespuestas(
      respuesta(pendiente({ esperandoConfirmacion: false })),
      respuesta(pendiente({ esperandoConfirmacion: false })),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);
    await screen.findByRole("heading", { name: "Todavía no recibimos la confirmación" });

    await userEvent.click(screen.getByRole("button", { name: "Verificar el pago" }));

    expect(await screen.findByText(/Todavía no hay novedades de MercadoPago/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "¡Tu pago se confirmó!" })).not.toBeInTheDocument();
  });

  it("si falla la verificación, muestra el motivo", async () => {
    simularRespuestas(
      respuesta(pendiente({ esperandoConfirmacion: false })),
      errorDelServidor(503, { codigo: "SERVICIO_NO_DISPONIBLE", erroresGenerales: ["No pudimos comunicarnos con MercadoPago."] }),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);
    await screen.findByRole("heading", { name: "Todavía no recibimos la confirmación" });

    await userEvent.click(screen.getByRole("button", { name: "Verificar el pago" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos comunicarnos con MercadoPago.");
  });

  it("si el pago fue rechazado lo explica y deja volver al carrito", async () => {
    simularRespuestas(
      respuesta(
        compra({
          estado: "PendienteDePago",
          pago: { estado: "Rechazado", medio: "Billetera virtual" },
          esperandoConfirmacion: false,
        }),
      ),
    );
    renderConProveedores(<ResultadoCompra id="v1" />);

    expect(await screen.findByRole("heading", { name: "No pudimos cobrar el pago" })).toBeInTheDocument();
    expect(screen.getByText(/no se hizo ningún cobro/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver al carrito" })).toHaveAttribute("href", "/carrito");
  });

  it("una compra que no existe no ofrece reintentar", async () => {
    simularRespuestas(
      errorDelServidor(404, { codigo: "NO_ENCONTRADO", erroresGenerales: ["No encontramos esa compra."] }),
    );
    renderConProveedores(<ResultadoCompra id="otra" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No encontramos esa compra.");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument());
  });
});
