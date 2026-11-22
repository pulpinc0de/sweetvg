import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { FichaProveedor } from "./FichaProveedor";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "p1" }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.unstubAllGlobals());

const MENSAJE_PRINCIPAL =
  "Es el único proveedor activo de Harina. Agregale otro proveedor a esos insumos desde su ficha antes de darlo de baja.";

const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "p1",
  nombre: "El Molino",
  contacto: "Carlos",
  email: "ventas@molino.com",
  telefono: "3751000001",
  observaciones: null,
  activo: true,
  insumos: [],
  calificacion: null,
  restricciones: { modificar: null, darDeBaja: null },
  ...cambios,
});

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json" },
  });

function simularApi({ rol = "Administrador", datos = ficha() }: { rol?: string; datos?: unknown } = {}) {
  const simulado = vi.fn((url: string, opciones?: RequestInit) => {
    if (url === "/api/auth/yo") {
      return Promise.resolve(json(200, { id: "u1", nombre: "Vane", rol, cambioObligatorio: false }));
    }
    if (url.endsWith("/dar-de-baja") && opciones?.method === "POST") {
      return Promise.resolve(json(200, ficha({ activo: false })));
    }
    return Promise.resolve(json(200, datos));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

describe("FichaProveedor", () => {
  it("muestra los datos, los insumos que provee y que todavía no tiene calificación", async () => {
    simularApi({
      datos: ficha({
        insumos: [{ id: "i1", nombre: "Harina", activo: true }],
      }),
    });
    renderConProveedores(<FichaProveedor id="p1" />);

    expect(await screen.findByRole("heading", { name: "El Molino" })).toBeInTheDocument();
    expect(screen.getByText("ventas@molino.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Harina" })).toHaveAttribute("href", "/panel/insumos/i1");
    expect(screen.getByText(/Todavía no tiene encargos calificados/)).toBeInTheDocument();
  });

  it("muestra el promedio de sus calificaciones, general y por criterio", async () => {
    simularApi({
      datos: ficha({
        calificacion: { despacho: 5, precio: 3, calidad: 5, general: 4.33, cantidad: 1 },
      }),
    });
    renderConProveedores(<FichaProveedor id="p1" />);

    const seccion = await screen.findByRole("region", { name: "Calificación" });
    expect(seccion).toHaveTextContent(/Promedio general:.*4,33 de 5 estrellas.*de 1 encargo calificado\./);
    expect(within(seccion).getByText("Velocidad de despacho").nextSibling).toHaveTextContent("5 de 5 estrellas");
    expect(within(seccion).getByText("Precio").nextSibling).toHaveTextContent("3 de 5 estrellas");
  });

  it("explica por qué no se puede dar de baja y deshabilita el botón", async () => {
    simularApi({
      datos: ficha({
        restricciones: { modificar: null, darDeBaja: MENSAJE_PRINCIPAL },
      }),
    });
    renderConProveedores(<FichaProveedor id="p1" />);

    expect(await screen.findByRole("button", { name: "Dar de baja proveedor" })).toBeDisabled();
    expect(screen.getByText(MENSAJE_PRINCIPAL)).toBeInTheDocument();
  });

  it("pide confirmación antes de dar de baja", async () => {
    const simulado = simularApi();
    renderConProveedores(<FichaProveedor id="p1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Dar de baja proveedor" }));
    const dialogo = await screen.findByRole("dialog");
    expect(simulado.mock.calls.some(([url]) => String(url).endsWith("/dar-de-baja"))).toBe(false);

    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar baja" }));
    expect(await screen.findByText("El proveedor se dio de baja.")).toBeInTheDocument();
  });

  it("el empleado solo consulta: no ve las acciones", async () => {
    simularApi({ rol: "Empleado" });
    renderConProveedores(<FichaProveedor id="p1" />);

    expect(await screen.findByRole("heading", { name: "El Molino" })).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: "Editar proveedor" })).not.toBeInTheDocument(),
    );
  });

  it("un proveedor dado de baja solo ofrece reactivarlo, con confirmación", async () => {
    const simulado = simularApi({ datos: ficha({ activo: false }) });
    simulado.mockImplementation((url: string, opciones?: RequestInit) => {
      if (url === "/api/auth/yo") {
        return Promise.resolve(
          json(200, { id: "u1", nombre: "Vane", rol: "Administrador", cambioObligatorio: false }),
        );
      }
      if (url.endsWith("/reactivar") && opciones?.method === "POST") {
        return Promise.resolve(json(200, ficha()));
      }
      return Promise.resolve(json(200, ficha({ activo: false })));
    });
    renderConProveedores(<FichaProveedor id="p1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Reactivar proveedor" }));
    expect(screen.queryByRole("button", { name: "Editar proveedor" })).not.toBeInTheDocument();
    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Reactivar proveedor" }));
    expect(await screen.findByText("El proveedor se reactivó.")).toBeInTheDocument();
  });
});
