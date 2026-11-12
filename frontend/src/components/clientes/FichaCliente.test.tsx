import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { FichaCliente } from "./FichaCliente";

let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "c1" }),
  useSearchParams: () => parametros,
}));

const MENSAJE_PEDIDOS =
  "El cliente posee pedidos activos. Deben resolverse o cancelarse antes de proceder con la baja.";

const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "c1",
  nombre: "Rocío",
  apellido: "Benítez",
  telefono: "3751401234",
  email: null,
  estado: "Activo",
  notaInterna: "Alérgica a las nueces",
  fechaRegistro: "2026-03-05",
  canalAlta: "Presencial",
  fechaUltimaCompra: null,
  tieneCuentaOnline: false,
  restricciones: { modificar: null, cambiarEmail: null, darDeBaja: null, reactivar: "El cliente ya está activo." },
  ...cambios,
});

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

/** Responde según la ruta pedida, para no depender del orden en que la pantalla consulta. */
function simularApi({
  rol = "Administrador",
  datos = ficha(),
  historial = [] as unknown[],
  alDarDeBaja,
}: {
  rol?: string;
  datos?: unknown;
  historial?: unknown[];
  alDarDeBaja?: () => Response;
} = {}) {
  const simulado = vi.fn((url: string, opciones?: RequestInit) => {
    if (url === "/api/auth/yo") {
      return Promise.resolve(json(200, { id: "u1", nombre: "Vane", rol, cambioObligatorio: false }));
    }
    if (url.endsWith("/historial")) return Promise.resolve(json(200, historial));
    if (url.endsWith("/dar-de-baja") && opciones?.method === "POST") {
      return Promise.resolve(alDarDeBaja ? alDarDeBaja() : json(200, ficha({ estado: "Inactivo" })));
    }
    return Promise.resolve(json(200, datos));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

beforeEach(() => {
  parametros = new URLSearchParams();
});
afterEach(() => vi.unstubAllGlobals());

describe("FichaCliente", () => {
  it("muestra los datos, la nota y el historial vacío", async () => {
    simularApi();
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByRole("heading", { name: "Rocío Benítez" })).toBeInTheDocument();
    expect(screen.getByText("3751401234")).toBeInTheDocument();
    expect(screen.getByText("Alérgica a las nueces")).toBeInTheDocument();
    expect(screen.getByText(/05\/03\/2026/)).toBeInTheDocument();
    expect(
      await screen.findByText("El cliente seleccionado no registra transacciones en el historial."),
    ).toBeInTheDocument();
  });

  it("el historial enlaza los pedidos con su detalle", async () => {
    simularApi({
      historial: [
        {
          tipo: "Pedido",
          tipoEtiqueta: "Pedido personalizado",
          id: "p9",
          numero: 9,
          fecha: "2026-04-01T15:00:00.000Z",
          descripcion: "Torta personalizada",
          montoTotal: 45000,
          estadoEtiqueta: "Entregado",
          productos: [],
        },
      ],
    });
    renderConProveedores(<FichaCliente id="c1" />);

    const enlace = await screen.findByRole("link", { name: "Pedido personalizado N° 9" });
    expect(enlace).toHaveAttribute("href", "/panel/pedidos/p9");
    expect(screen.getByText(/Entregado/)).toBeInTheDocument();
  });

  it("un empleado no ve la baja", async () => {
    simularApi({ rol: "Empleado" });
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByRole("button", { name: "Editar datos" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Dar de baja" })).not.toBeInTheDocument());
  });

  it("con pedidos activos la baja está bloqueada y se explica por qué", async () => {
    simularApi({
      datos: ficha({
        restricciones: { modificar: null, cambiarEmail: null, darDeBaja: MENSAJE_PEDIDOS, reactivar: "x" },
      }),
    });
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByRole("button", { name: "Dar de baja" })).toBeDisabled();
    expect(screen.getByText(MENSAJE_PEDIDOS)).toBeInTheDocument();
  });

  it("pide confirmación antes de dar de baja y muestra el resultado", async () => {
    const fetchSimulado = simularApi();
    renderConProveedores(<FichaCliente id="c1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Dar de baja" }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText(/historial de compras y pedidos se conserva/)).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar baja" }));

    expect(await screen.findByText("El cliente se dio de baja.")).toBeInTheDocument();
    const llamada = fetchSimulado.mock.calls.find(([url]) => url.endsWith("/dar-de-baja"));
    expect(JSON.parse(llamada?.[1]?.body as string)).toEqual({ confirmar: true });
  });

  it("si el servidor rechaza la baja, lo muestra en el diálogo", async () => {
    simularApi({
      alDarDeBaja: () =>
        json(409, { statusCode: 409, codigo: "REGLA_DE_NEGOCIO", errores: {}, erroresGenerales: [MENSAJE_PEDIDOS] }),
    });
    renderConProveedores(<FichaCliente id="c1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Dar de baja" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar baja" }));
    expect(await within(dialogo).findByText(MENSAJE_PEDIDOS)).toBeInTheDocument();
  });

  it("el correo de un cliente con cuenta online no se puede editar", async () => {
    const motivo = "Es el correo con el que el cliente entra a la tienda online, así que no se puede cambiar desde acá.";
    simularApi({
      datos: ficha({
        email: "rocio@correo.com",
        tieneCuentaOnline: true,
        restricciones: { modificar: null, cambiarEmail: motivo, darDeBaja: null, reactivar: "x" },
      }),
    });
    renderConProveedores(<FichaCliente id="c1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Editar datos" }));
    expect(screen.getByLabelText(/Correo electrónico/)).toBeDisabled();
    expect(screen.getByText(motivo)).toBeInTheDocument();
  });
});
