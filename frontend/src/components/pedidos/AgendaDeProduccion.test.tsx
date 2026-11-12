import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { AgendaDeProduccion } from "./AgendaDeProduccion";

const orden = (cambios: Record<string, unknown> = {}) => ({
  ordenId: "o1",
  pedidoId: "p1",
  numero: 7,
  cliente: "Rocío Benítez",
  telefono: "3751401234",
  tipoPedidoEtiqueta: "Torta personalizada",
  descripcion: "Torta de 2 pisos, 3 kg",
  fechaRetiro: "2026-11-20T18:00:00.000Z",
  fechaInicioSugerida: "2026-11-18",
  tiempoEstimadoDias: 1,
  ajusteManual: 0,
  diasDeTrabajo: 1,
  ajustable: true,
  estado: "Senado",
  estadoEtiqueta: "Señado",
  enRiesgo: false,
  siguienteEstado: { estado: "EnProduccion", accion: "Iniciar producción" },
  saldoPendiente: 20000,
  ...cambios,
});

const agenda = {
  hoy: "2026-11-12",
  ordenes: [
    orden({ enRiesgo: true }),
    orden({
      ordenId: "o2",
      pedidoId: "p2",
      numero: 8,
      estado: "ListoParaEntrega",
      estadoEtiqueta: "Listo para retirar",
      ajustable: false,
      siguienteEstado: { estado: "Entregado", accion: "Confirmar entrega" },
    }),
  ],
  semanas: [{ desde: "2026-11-16", hasta: "2026-11-22", pedidos: 9, capacidadMaxima: 10, alerta: true }],
  periodosNoLaborables: [{ fechaDesde: "2026-12-24", fechaHasta: "2026-12-26", motivo: "Navidad" }],
};

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

function simularApi(rol: string, datos: unknown = agenda) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      Promise.resolve(
        url === "/api/auth/yo"
          ? json(200, { id: "u1", nombre: "Vane", rol, cambioObligatorio: false })
          : json(200, datos),
      ),
    ),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("AgendaDeProduccion", () => {
  it("ordena por etapa, marca los atrasados y muestra la carga de la semana", async () => {
    simularApi("Empleado");
    renderConProveedores(<AgendaDeProduccion />);

    expect(await screen.findByText("Hay 1 pedido que ya tendría que haber empezado.")).toBeInTheDocument();
    const porEmpezar = screen.getByRole("region", { name: /Por empezar/ });
    expect(within(porEmpezar).getByText("Atrasado")).toBeInTheDocument();
    expect(within(porEmpezar).getByRole("button", { name: "Iniciar producción" })).toBeInTheDocument();
    const listos = screen.getByRole("region", { name: /Listos para entregar/ });
    expect(within(listos).getByRole("button", { name: "Confirmar entrega" })).toBeInTheDocument();
    expect(within(listos).getByText("Saldo a cobrar")).toBeInTheDocument();
    expect(screen.getByText("Semana casi completa")).toBeInTheDocument();
    expect(screen.getByText(/Navidad/)).toBeInTheDocument();
  });

  it("solo el Administrador ve el ajuste de días, y solo en órdenes que no empezaron", async () => {
    simularApi("Administrador");
    renderConProveedores(<AgendaDeProduccion />);
    expect(await screen.findAllByRole("button", { name: "Ajustar días" })).toHaveLength(1);
  });

  it("un empleado no ve el ajuste", async () => {
    simularApi("Empleado");
    renderConProveedores(<AgendaDeProduccion />);
    await screen.findByText("Por empezar", { exact: false });
    expect(screen.queryByRole("button", { name: "Ajustar días" })).not.toBeInTheDocument();
  });

  it("sin órdenes lo explica", async () => {
    simularApi("Empleado", { ...agenda, ordenes: [], semanas: [] });
    renderConProveedores(<AgendaDeProduccion />);
    expect(await screen.findByText("No hay pedidos en producción")).toBeInTheDocument();
  });
});
