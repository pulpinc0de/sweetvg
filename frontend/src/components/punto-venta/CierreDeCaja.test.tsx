import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { CierreDeCaja } from "./CierreDeCaja";

const RESUMEN = {
  fecha: "2026-11-13",
  desde: null,
  totalEfectivo: 15000,
  totalTransferencia: 5000,
  totalQR: 0,
  totalDescuentos: 1000,
  totalGeneral: 20000,
  conceptos: [{ nombre: "Ventas de vidriera", cantidad: 3, monto: 20000 }],
  cantidadCobros: 3,
  totalOnline: 8000,
};

const CIERRE = { ...RESUMEN, id: "k1", hora: "20:15", realizadoPor: "Vanesa Gamón" };

afterEach(() => vi.unstubAllGlobals());

describe("CierreDeCaja", () => {
  it("muestra el resumen del día y registra el cierre después de confirmar", async () => {
    const fetchSimulado = simularRespuestas(
      { status: 200, cuerpo: { cerrado: false, resumen: RESUMEN } },
      { status: 201, cuerpo: CIERRE },
    );
    renderConProveedores(<CierreDeCaja />);

    expect(await screen.findByText("Total cobrado")).toBeInTheDocument();
    expect(screen.getByText("Cobrado online (billetera virtual)")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Confirmar cierre de caja" }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText(/no se puede modificar/)).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar cierre" }));

    expect(await screen.findByText(/El cierre de caja quedó registrado a las 20:15/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Descargar comprobante/ })).toHaveAttribute(
      "href",
      "/api/cierre-caja/k1/pdf",
    );
    expect(fetchSimulado.mock.calls[1][1].method).toBe("POST");
  });

  it("si la caja ya se cerró, la muestra solo para consultar", async () => {
    simularRespuestas({ status: 200, cuerpo: { cerrado: true, cierre: CIERRE } });
    renderConProveedores(<CierreDeCaja />);

    expect(await screen.findByText(/ya fue registrado por Vanesa Gamón/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar cierre de caja" })).not.toBeInTheDocument();
  });

  it("sin movimientos avisa que se puede cerrar en cero", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: {
        cerrado: false,
        resumen: { ...RESUMEN, totalEfectivo: 0, totalTransferencia: 0, totalGeneral: 0, conceptos: [], cantidadCobros: 0 },
      },
    });
    renderConProveedores(<CierreDeCaja />);
    expect(await screen.findByText(/No se registraron movimientos en el día de hoy/)).toBeInTheDocument();
  });
});
