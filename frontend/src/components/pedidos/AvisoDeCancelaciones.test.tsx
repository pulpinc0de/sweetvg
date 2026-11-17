import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { AvisoDeCancelaciones } from "./AvisoDeCancelaciones";

afterEach(() => vi.unstubAllGlobals());

const cancelado = (cambios = {}) => ({
  id: "p1",
  numero: 12,
  cliente: "María Pérez",
  telefono: "3751123456",
  tipoPedidoEtiqueta: "Torta personalizada",
  fechaRetiro: "2026-11-20T13:00:00.000Z",
  fechaCancelacion: "2026-11-16T18:15:00.000Z",
  conSena: true,
  montoRetenido: 25000,
  ...cambios,
});

describe("AvisoDeCancelaciones", () => {
  it("lista los pedidos que cancelaron los clientes, con la fecha que quedó libre y la seña retenida", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: [cancelado(), cancelado({ id: "p2", numero: 13, cliente: "Gladis Pereyra", conSena: false, montoRetenido: 0 })],
    });
    renderConProveedores(<AvisoDeCancelaciones />);

    const aviso = await screen.findByRole("region", { name: "Pedidos cancelados por clientes" });
    const [conSena, sinSena] = within(aviso).getAllByRole("listitem");
    expect(within(conSena).getByRole("link", { name: "Pedido N° 12 · María Pérez" })).toHaveAttribute(
      "href",
      "/panel/pedidos/p1",
    );
    expect(conSena).toHaveTextContent("Queda libre el retiro del viernes 20/11 a las 10:00.");
    expect(conSena).toHaveTextContent(/La seña de \$\s25\.000 queda retenida\./);
    expect(conSena).toHaveTextContent("Teléfono 3751123456");
    expect(sinSena).toHaveTextContent("Lo canceló sin cargo, antes de pagar la seña.");
  });

  it("no muestra nada si ningún cliente canceló en los últimos días", async () => {
    const simulado = simularRespuestas({ status: 200, cuerpo: [] });
    const { container } = renderConProveedores(<AvisoDeCancelaciones />);
    await vi.waitFor(() => expect(simulado).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
