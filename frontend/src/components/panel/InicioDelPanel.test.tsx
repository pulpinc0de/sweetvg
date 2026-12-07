import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { InicioDelPanel } from "./InicioDelPanel";

const perfil = (rol: string) => ({ nombre: "Vane", apellido: "Gamón", rol, cambioObligatorio: false });

const dia = (fecha: string, retiros: object[] = [], noLaborable: string | null = null) => ({
  fecha,
  noLaborable,
  retiros,
});

const agenda = {
  dias: [
    dia("2026-12-07"),
    dia("2026-12-08", [], "Inmaculada Concepción"),
    dia("2026-12-09", [
      {
        tipo: "CompraOnline",
        id: "v1",
        numero: 41,
        cliente: "Ana Ruiz",
        hora: "09:00",
        detalle: "Compra online",
        estadoEtiqueta: "Pagada, sin retirar",
      },
      {
        tipo: "Pedido",
        id: "pe1",
        numero: 7,
        cliente: "María Sosa",
        hora: "11:00",
        detalle: "Torta",
        estadoEtiqueta: "Señado",
      },
    ]),
    dia("2026-12-10"),
  ],
  semanas: [
    { desde: "2026-12-07", hasta: "2026-12-13", pedidos: 9, capacidadMaxima: 10, alerta: true },
    { desde: "2026-12-14", hasta: "2026-12-20", pedidos: 3, capacidadMaxima: 10, alerta: false },
  ],
  umbralAlerta: 8,
};

const ventas = {
  desde: "2026-11-08",
  hasta: "2026-12-07",
  total: 150000,
  cantidad: 12,
  totalAnterior: 100000,
  variacion: 50,
  evolucion: [{ desde: "2026-12-07", etiqueta: "07/12", cantidad: 12, total: 150000 }],
};

/** Todo lo que pide el inicio; cada prueba cambia lo que le interesa. */
const servidor = (rol = "Administrador", cambios: Record<string, unknown> = {}) =>
  simularApi({
    "GET auth/perfil": perfil(rol),
    "GET pedidos/agenda-inicio": agenda,
    "GET reportes/resumen-inicio": ventas,
    "GET pedidos/resumen-inicio": sinResponder,
    "GET insumos/lotes/resumen-vencimientos": sinResponder,
    "GET pedidos/cancelados-por-clientes": [],
    "GET pedidos/avisos-de-insumos": [],
    "GET insumos/resumen-stock-bajo": sinResponder,
    ...cambios,
  });

const bloque = (nombre: string) => screen.findByRole("region", { name: nombre });

vi.mock("@/hooks/useSesion", async () => {
  const { useQuery } = await import("@tanstack/react-query");
  const { api } = await import("@/lib/api");
  return { useSesion: () => useQuery({ queryKey: ["perfil"], queryFn: () => api("auth/perfil") }) };
});

afterEach(() => vi.unstubAllGlobals());

describe("InicioDelPanel", () => {
  it("abre la semana en el primer día con retiros y cada uno lleva a su pedido o venta", async () => {
    servidor();
    renderConProveedores(<InicioDelPanel />);
    const retiros = await bloque("Retiros de la semana");

    const pedido = await within(retiros).findByRole("link", { name: /María Sosa/ });
    expect(pedido).toHaveAttribute("href", "/panel/pedidos/pe1");
    expect(within(retiros).getByRole("link", { name: /Ana Ruiz/ })).toHaveAttribute("href", "/panel/ventas/v1");
    expect(within(retiros).getByRole("button", { name: /9 de diciembre: 2 retiros/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("al tocar un día muestra el suyo, con el motivo si no es laborable", async () => {
    servidor();
    renderConProveedores(<InicioDelPanel />);
    const retiros = await bloque("Retiros de la semana");

    await userEvent.click(
      await within(retiros).findByRole("button", { name: /8 de diciembre: sin retiros, no laborable/ }),
    );

    expect(within(retiros).getByText("Día no laborable: Inmaculada Concepción")).toBeInTheDocument();
    expect(within(retiros).getByText("No hay retiros para este día.")).toBeInTheDocument();
  });

  it("muestra la carga de las semanas y las ventas al Administrador", async () => {
    servidor();
    renderConProveedores(<InicioDelPanel />);

    const carga = await bloque("Carga que viene");
    expect(await within(carga).findByText(/cerca de la capacidad/)).toBeInTheDocument();
    expect(within(carga).getByText(/Capacidad: 10 por semana/)).toBeInTheDocument();
    const deVentas = await bloque("Ventas de los últimos 30 días");
    expect(await within(deVentas).findByText("12 ventas")).toBeInTheDocument();
    expect(within(deVentas).getByText(/▲ 50 %/)).toBeInTheDocument();
  });

  it("el Empleado no ve las ventas ni las pide", async () => {
    const pedidos = servidor("Empleado");
    renderConProveedores(<InicioDelPanel />);

    await bloque("Carga que viene");
    expect(screen.queryByRole("region", { name: "Ventas de los últimos 30 días" })).toBeNull();
    expect(pedidos.mock.calls.some(([url]) => url.includes("reportes/"))).toBe(false);
  });

  it("avisa cuando las ventas bajaron y cuando no hubo ninguna", async () => {
    servidor("Administrador", { "GET reportes/resumen-inicio": { ...ventas, cantidad: 1, variacion: -20 } });
    const { unmount } = renderConProveedores(<InicioDelPanel />);
    expect(await screen.findByText(/▼ 20 %/)).toBeInTheDocument();
    expect(screen.getByText("1 venta")).toBeInTheDocument();
    unmount();

    servidor("Administrador", { "GET reportes/resumen-inicio": { ...ventas, cantidad: 0, variacion: null } });
    renderConProveedores(<InicioDelPanel />);
    expect(await screen.findByText("Todavía no hay ventas")).toBeInTheDocument();
  });

  it("si algo falla, cada bloque muestra el error y deja reintentar", async () => {
    const error = () => falla(500, { erroresGenerales: ["Ocurrió un problema."] });
    const pedidos = servidor("Administrador", {
      "GET pedidos/agenda-inicio": error,
      "GET reportes/resumen-inicio": error,
    });
    renderConProveedores(<InicioDelPanel />);

    for (const nombre of ["Retiros de la semana", "Carga que viene", "Ventas de los últimos 30 días"]) {
      const region = await bloque(nombre);
      await userEvent.click(await within(region).findByRole("button", { name: /Reintentar|de nuevo/ }));
    }
    expect(pedidos.mock.calls.filter(([url]) => url.includes("reportes/")).length).toBeGreaterThan(1);
  });
});
