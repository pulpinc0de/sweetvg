import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { DetalleDeVenta } from "./DetalleDeVenta";

const VENTA = {
  id: "v1",
  numeroVenta: 7,
  fechaHora: "2026-11-13T15:00:00.000Z",
  estado: "Activa",
  cliente: { id: "c1", nombre: "Carla Gómez" },
  atendidoPor: "Ema Pérez",
  lineas: [
    { modalidadId: "m1", producto: "Torta Rogel", presentacion: "Porción", cantidad: 3, precioUnitario: 3300, subtotal: 9900 },
  ],
  subtotal: 9900,
  porcentajeDescuento: 10,
  montoDescuento: 990,
  motivoDescuento: "Cliente frecuente",
  autorizoDescuento: "Vanesa Gamón",
  canalOrigen: "Presencial",
  fechaHoraRetiro: null,
  fechaHoraRetiroEfectivo: null,
  retirable: false,
  total: 8910,
  pago: { medio: "Transferencia", montoRecibido: null, vuelto: 0, comprobante: "OP-1" },
  anulable: true,
  motivoNoAnulable: null,
};

/** Una compra de la tienda online, ya pagada, que el cliente todavía no retiró. */
const COMPRA_ONLINE = {
  ...VENTA,
  id: "v2",
  numeroVenta: 15,
  estado: "PagadoPendienteDeRetiro",
  canalOrigen: "Online",
  fechaHoraRetiro: "2026-11-20T13:30:00.000Z",
  retirable: true,
  atendidoPor: null,
  porcentajeDescuento: null,
  montoDescuento: 0,
  motivoDescuento: null,
  autorizoDescuento: null,
  anulable: false,
  motivoNoAnulable: "Las compras de la tienda online no se anulan desde el mostrador.",
};

afterEach(() => vi.unstubAllGlobals());

describe("DetalleDeVenta", () => {
  it("una compra online por retirar se marca como retirada después de confirmar, y no se puede anular", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: COMPRA_ONLINE },
      {
        status: 200,
        cuerpo: { ...COMPRA_ONLINE, estado: "Retirada", retirable: false, fechaHoraRetiroEfectivo: "2026-11-20T13:45:00.000Z" },
      },
    );
    renderConProveedores(<DetalleDeVenta id="v2" />);

    expect(await screen.findByText("Pagada, por retirar")).toBeInTheDocument();
    expect(screen.getByText("Tienda online")).toBeInTheDocument();
    expect(screen.getByText("20/11/2026 10:30 hs")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Anular venta" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Marcar como retirada" }));
    const dialogo = await screen.findByRole("dialog", { name: "¿El cliente retiró la compra?" });
    expect(within(dialogo).getByText(/No se puede deshacer/)).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, la retiró" }));

    expect(await screen.findByText(/La compra quedó como retirada/)).toBeInTheDocument();
    expect(screen.getByText("Retirada")).toBeInTheDocument();
    expect(screen.getByText("Retirada el")).toBeInTheDocument();
    expect(screen.getByText("20/11/2026 10:45 hs")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar como retirada" })).not.toBeInTheDocument();
    expect(String(simulado.mock.calls[1][0])).toMatch(/punto-venta\/ventas\/v2\/retirar$/);
  });

  it("si el servidor rechaza el retiro, lo muestra en la confirmación", async () => {
    simularRespuestas(
      { status: 200, cuerpo: COMPRA_ONLINE },
      errorDelServidor(409, { erroresGenerales: ["Esta compra ya figura como retirada."], codigo: "REGLA_DE_NEGOCIO" }),
    );
    renderConProveedores(<DetalleDeVenta id="v2" />);

    await userEvent.click(await screen.findByRole("button", { name: "Marcar como retirada" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, la retiró" }));

    expect(await within(dialogo).findByText("Esta compra ya figura como retirada.")).toBeInTheDocument();
  });

  it("muestra el comprobante con el descuento y anula la venta después de confirmar", async () => {
    simularRespuestas(
      { status: 200, cuerpo: VENTA },
      { status: 200, cuerpo: { ...VENTA, estado: "Anulada", anulable: false, motivoNoAnulable: "Esta venta ya está anulada." } },
    );
    renderConProveedores(<DetalleDeVenta id="v1" />);

    expect(await screen.findByText("Venta N° 7")).toBeInTheDocument();
    expect(screen.getByText("Carla Gómez")).toBeInTheDocument();
    expect(screen.getByText(/Motivo: Cliente frecuente/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Anular venta" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Aceptar anulación" }));

    expect(await screen.findByText(/La venta quedó anulada/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Anular venta" })).not.toBeInTheDocument();
  });

  it("si la venta ya está en un cierre de caja, explica por qué no se puede anular", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: {
        ...VENTA,
        anulable: false,
        motivoNoAnulable: "Esta venta pertenece a un cierre de caja ya realizado: no se puede anular.",
      },
    });
    renderConProveedores(<DetalleDeVenta id="v1" />);
    expect(await screen.findByText(/pertenece a un cierre de caja ya realizado/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Anular venta" })).not.toBeInTheDocument();
  });

  it("muestra el rechazo del servidor dentro del diálogo", async () => {
    simularRespuestas(
      { status: 200, cuerpo: VENTA },
      errorDelServidor(409, {
        codigo: "REGLA_DE_NEGOCIO",
        erroresGenerales: ["Esta venta pertenece a un cierre de caja ya realizado: no se puede anular."],
      }),
    );
    renderConProveedores(<DetalleDeVenta id="v1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Anular venta" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Aceptar anulación" }));
    expect(await within(dialogo).findByText(/cierre de caja ya realizado/)).toBeInTheDocument();
  });
});
