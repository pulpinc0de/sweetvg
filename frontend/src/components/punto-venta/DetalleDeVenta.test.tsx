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
  total: 8910,
  pago: { medio: "Transferencia", montoRecibido: null, vuelto: 0, comprobante: "OP-1" },
  anulable: true,
  motivoNoAnulable: null,
};

afterEach(() => vi.unstubAllGlobals());

describe("DetalleDeVenta", () => {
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
