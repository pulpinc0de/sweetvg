import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { ResultadoCompraPorRuta, volvioSinPagar } from "./ResultadoCompra";

const reemplazar = vi.fn();
let parametros = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: reemplazar }),
  useParams: () => ({ id: "v1" }),
  usePathname: () => "/compra/v1",
  useSearchParams: () => parametros,
}));

beforeEach(() => {
  reemplazar.mockClear();
  parametros = new URLSearchParams();
});

describe("volvioSinPagar", () => {
  it("reconoce el regreso de MercadoPago sin ningún pago", () => {
    expect(
      volvioSinPagar(new URLSearchParams("collection_id=null&collection_status=null&payment_id=null&status=null")),
    ).toBe(true);
  });

  it("no lo confunde con un pago aprobado, rechazado o con la página abierta a mano", () => {
    expect(volvioSinPagar(new URLSearchParams("payment_id=123&status=approved"))).toBe(false);
    expect(volvioSinPagar(new URLSearchParams("payment_id=123&status=rejected"))).toBe(false);
    expect(volvioSinPagar(new URLSearchParams(""))).toBe(false);
  });
});

describe("ResultadoCompraPorRuta al volver de MercadoPago sin pagar", () => {
  it("lleva al cliente al carrito en lugar de dejarlo esperando una confirmación", async () => {
    parametros = new URLSearchParams("payment_id=null&status=null");
    renderConProveedores(<ResultadoCompraPorRuta />);

    expect(await screen.findByText("Volviendo a tu carrito…")).toBeInTheDocument();
    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/carrito"));
  });
});
