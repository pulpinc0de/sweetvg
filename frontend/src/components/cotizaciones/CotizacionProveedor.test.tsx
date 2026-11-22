import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { CotizacionProveedor } from "./CotizacionProveedor";

const cotizacion = (cambios = {}) => ({
  numeroSdc: 12,
  proveedor: "El Molino",
  fechaVencimiento: "2026-11-22T13:00:00.000Z",
  abierta: true,
  motivoCerrada: null,
  fechaRespuesta: null,
  items: [
    {
      detalleId: "d1",
      insumo: "Harina 0000",
      unidad: "kg",
      cantidadSolicitada: 50,
      precioUnitario: null,
      cantidadOfrecida: null,
      noLoTengo: false,
    },
    {
      detalleId: "d2",
      insumo: "Azúcar",
      unidad: "kg",
      cantidadSolicitada: 20,
      precioUnitario: null,
      cantidadOfrecida: null,
      noLoTengo: false,
    },
  ],
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("CotizacionProveedor", () => {
  it("muestra lo que se pide y hasta cuándo puede responder", async () => {
    simularRespuestas({ status: 200, cuerpo: cotizacion() });
    renderConProveedores(<CotizacionProveedor token="abc" />);

    expect(await screen.findByRole("heading", { name: "Solicitud de cotización N° 12" })).toBeInTheDocument();
    expect(screen.getByText("Necesitamos 50 kg")).toBeInTheDocument();
    expect(screen.getByText(/Podés corregirlo hasta el 22\/11\/2026 10:00 hs/)).toBeInTheDocument();
  });

  it("envía precio y cantidad con coma, y lo que no tiene, sin precio", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: cotizacion() },
      { status: 200, cuerpo: cotizacion({ fechaRespuesta: "2026-11-20T15:00:00.000Z" }) },
    );
    renderConProveedores(<CotizacionProveedor token="abc" />);

    await userEvent.type(await screen.findByLabelText(/^Precio por kg de Harina 0000/), "1250,50");
    await userEvent.type(screen.getByLabelText(/^Cuánto podés entregar de Harina 0000/), "30");
    const azucar = screen.getByText("Azúcar").closest("li") as HTMLElement;
    await userEvent.click(within(azucar).getByRole("checkbox", { name: "No lo tengo" }));
    expect(within(azucar).queryByLabelText(/^Precio por kg/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Enviar la cotización" }));

    expect(await screen.findByText("¡Gracias! Guardamos tu cotización.")).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toBe("/api/cotizacion-proveedor/abc");
    expect(opciones.method).toBe("PUT");
    expect(JSON.parse(opciones.body as string)).toEqual({
      items: [
        { detalleId: "d1", precioUnitario: 1250.5, cantidadOfrecida: 30 },
        { detalleId: "d2", noLoTengo: true },
      ],
    });
  });

  it("muestra junto a cada campo lo que el servidor rechaza", async () => {
    simularRespuestas(
      { status: 200, cuerpo: cotizacion() },
      errorDelServidor(422, {
        errores: { "items.0.cantidadOfrecida": ["Indicá cuánto podés entregar, o marcá que no lo tenés."] },
      }),
    );
    renderConProveedores(<CotizacionProveedor token="abc" />);

    await userEvent.type(await screen.findByLabelText(/^Precio por kg de Harina 0000/), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Enviar la cotización" }));

    expect(
      await screen.findByText("Indicá cuánto podés entregar, o marcá que no lo tenés."),
    ).toBeInTheDocument();
    expect(screen.getByText("Revisá los datos marcados.")).toBeInTheDocument();
  });

  it("cerrada, explica por qué y no deja cambiar nada", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: cotizacion({
        abierta: false,
        motivoCerrada: "Esta cotización ya se cerró. Gracias por responder.",
        fechaRespuesta: "2026-11-20T15:00:00.000Z",
      }),
    });
    renderConProveedores(<CotizacionProveedor token="abc" />);

    expect(await screen.findByText("Esta cotización ya se cerró. Gracias por responder.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Precio por kg de Harina 0000/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Enviar|Guardar/ })).toBeNull();
  });

  it("un enlace que no sirve muestra el mensaje del servidor, sin ofrecer reintentar", async () => {
    simularRespuestas(
      errorDelServidor(404, {
        codigo: "NO_ENCONTRADO",
        erroresGenerales: ["Este enlace no es válido. Revisá que esté completo o pedile a SweetVG uno nuevo."],
      }),
    );
    renderConProveedores(<CotizacionProveedor token="abc" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Este enlace no es válido.");
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).toBeNull();
  });
});
