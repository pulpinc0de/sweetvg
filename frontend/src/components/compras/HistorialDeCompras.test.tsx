import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { HistorialDeCompras } from "./HistorialDeCompras";

const compra = (cambios = {}) => ({
  id: "v1",
  numeroVenta: 12,
  fechaHora: "2026-11-02T13:00:00.000Z",
  fechaHoraRetiro: "2026-11-04T15:00:00.000Z",
  fechaHoraRetiroEfectivo: null,
  tipo: "Compra estándar",
  resumen: "2 × Chocotorta (Porción)",
  montoTotal: 6000,
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("HistorialDeCompras", () => {
  it("muestra la carga y después cada compra con lo que armó el servidor", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [
        compra(),
        compra({ id: "v2", numeroVenta: 9, resumen: "1 × Tarta (Entera)", montoTotal: 24000 }),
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
