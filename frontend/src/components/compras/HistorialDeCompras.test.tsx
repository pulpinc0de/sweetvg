import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { HistorialDeCompras } from "./HistorialDeCompras";

const compra = (cambios = {}) => ({
  origen: "Compra",
  id: "v1",
  numero: 12,
  fechaHora: "2026-11-02T13:00:00.000Z",
  fechaHoraRetiro: "2026-11-04T15:00:00.000Z",
  fechaHoraRetiroEfectivo: null,
  tipo: "Compra estándar",
  resumen: "2 × Chocotorta (Porción)",
  montoTotal: 6000,
  pagos: [],
  ...cambios,
});

const pedidoEntregado = {
  origen: "Pedido",
  id: "p1",
  numero: 4609,
  fechaHora: "2026-11-20T16:15:00.000Z",
  fechaHoraRetiro: "2026-11-25T15:00:00.000Z",
  fechaHoraRetiroEfectivo: "2026-11-25T15:30:00.000Z",
  tipo: "Torta personalizada",
  resumen: "Torta de 1 piso, 2 kg",
  montoTotal: 43000,
  pagos: [
    { concepto: "Seña", medio: "Billetera virtual", monto: 21500 },
    { concepto: "Saldo", medio: "Efectivo", monto: 21500 },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe("HistorialDeCompras", () => {
  it("muestra la carga y después cada compra con lo que armó el servidor", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        compra(),
        compra({ id: "v2", numero: 9, resumen: "1 × Tarta (Entera)", montoTotal: 24000 }),
      ],
    });
    renderConProveedores(<HistorialDeCompras />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando tus compras");
    expect(await screen.findByText("2 × Chocotorta (Porción)")).toBeInTheDocument();
    expect(
      screen.getByText(/N° 12 · Comprada el 02\/11\/2026 10:00 hs · Retiro: 04\/11\/2026 12:00 hs/),
    ).toBeInTheDocument();
    expect(screen.getByText(/6\.000/)).toBeInTheDocument();
    expect(screen.getByText(/24\.000/)).toBeInTheDocument();
    // Cada compra lleva a su comprobante.
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/compra/v1");
  });

  it("un pedido personalizado entregado figura con la seña y el saldo, cada uno con su medio, y lleva a su detalle", async () => {
    simularRespuestas({ status: 200, cuerpo: [pedidoEntregado, compra()] });
    renderConProveedores(<HistorialDeCompras />);

    expect(await screen.findByText("Torta de 1 piso, 2 kg")).toBeInTheDocument();
    expect(
      screen.getByText(/Torta personalizada · N° 4609 · Pedido el 20\/11\/2026 13:15 hs · Entregado el 25\/11\/2026 12:30 hs/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Seña: \$\s?21\.500 \(Billetera virtual\) · Saldo: \$\s?21\.500 \(Efectivo\)/),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/pedido/p1");
    expect(screen.getAllByRole("link")[1]).toHaveAttribute("href", "/compra/v1");
  });

  it("pide al servidor el orden elegido: por fecha de compra o por fecha de retiro", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: [compra()] },
      { status: 200, cuerpo: [compra()] },
      { status: 200, cuerpo: [compra()] },
    );
    renderConProveedores(<HistorialDeCompras />);
    await screen.findByText("2 × Chocotorta (Porción)");
    expect(String(simulado.mock.calls[0][0])).toMatch(/compras\/historial\?orden=compra&sentido=reciente$/);

    await userEvent.selectOptions(screen.getByLabelText("Ordenar por"), "retiro");
    await userEvent.selectOptions(screen.getByLabelText("Mostrar primero"), "antiguo");

    await vi.waitFor(() => expect(simulado).toHaveBeenCalledTimes(3));
    expect(String(simulado.mock.calls[2][0])).toMatch(/compras\/historial\?orden=retiro&sentido=antiguo$/);
  });

  it("si se sabe cuándo la retiró, lo muestra en lugar del retiro elegido", async () => {
    simularRespuestas({ status: 200, cuerpo: [compra({ fechaHoraRetiroEfectivo: "2026-11-04T16:32:00.000Z" })] });
    renderConProveedores(<HistorialDeCompras />);

    expect(await screen.findByText(/Retirada el 04\/11\/2026 13:32 hs/)).toBeInTheDocument();
    expect(screen.queryByText(/Retiro: /)).not.toBeInTheDocument();
  });

  it("sin compras retiradas, lo explica", async () => {
    simularRespuestas({ status: 200, cuerpo: [] });
    renderConProveedores(<HistorialDeCompras />);

    expect(
      await screen.findByText("Todavía no registrás compras finalizadas en tu cuenta."),
    ).toBeInTheDocument();
  });

  it("si falla, muestra el mensaje del servidor y deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { erroresGenerales: ["No pudimos cargar tus compras."] }),
      { status: 200, cuerpo: [compra()] },
    );
    renderConProveedores(<HistorialDeCompras />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar tus compras.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByText("2 × Chocotorta (Porción)")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
