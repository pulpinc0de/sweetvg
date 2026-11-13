import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { PuntoDeVenta } from "./PuntoDeVenta";

const CATALOGO = {
  categorias: [{ id: "c1", nombre: "Tortas" }],
  productos: [
    {
      id: "p1",
      nombre: "Torta Rogel",
      categoria: { id: "c1", nombre: "Tortas" },
      unidadBase: "porción",
      unidadesDisponibles: 10,
      presentaciones: [
        { id: "m1", nombre: "Porción", precio: 3300, unidadesBase: 1, maximo: 10 },
        { id: "m2", nombre: "Entera", precio: 25000, unidadesBase: 8, maximo: 1 },
      ],
    },
  ],
};

const calculo = (cantidad: number, montoRecibido?: number) => ({
  lineas: [
    {
      modalidadId: "m1",
      producto: "Torta Rogel",
      presentacion: "Porción",
      cantidad,
      precioUnitario: 3300,
      subtotal: 3300 * cantidad,
    },
  ],
  subtotal: 3300 * cantidad,
  porcentajeDescuento: null,
  montoDescuento: 0,
  total: 3300 * cantidad,
  cliente: null,
  montoRecibido: montoRecibido ?? null,
  vuelto: montoRecibido === undefined ? null : montoRecibido - 3300 * cantidad,
  montoFaltante: null,
});

const COMPROBANTE = {
  id: "v1",
  numeroVenta: 7,
  fechaHora: "2026-11-13T15:00:00.000Z",
  estado: "Activa",
  cliente: null,
  atendidoPor: "Ema Pérez",
  lineas: calculo(2).lineas,
  subtotal: 6600,
  porcentajeDescuento: null,
  montoDescuento: 0,
  motivoDescuento: null,
  autorizoDescuento: null,
  total: 6600,
  pago: { medio: "Efectivo", montoRecibido: 10000, vuelto: 3400, comprobante: null },
  anulable: true,
  motivoNoAnulable: null,
};

const json = (status: number, cuerpo: unknown) =>
  Promise.resolve(
    new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } }),
  );

/** Responde según la ruta: el cálculo puede pedirse varias veces mientras se arma la venta. */
function simularApi(calcular: (cuerpo: { items: { cantidad: number }[]; montoRecibido?: number }) => Promise<Response>) {
  const simulado = vi.fn((url: string, init?: RequestInit) => {
    if (url === "/api/punto-venta/productos") return json(200, CATALOGO);
    if (url === "/api/punto-venta/ventas/calcular") return calcular(JSON.parse(init?.body as string));
    if (url === "/api/punto-venta/ventas") return json(201, COMPROBANTE);
    return json(404, {});
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => vi.unstubAllGlobals());

describe("PuntoDeVenta", () => {
  it("arma la venta, muestra el total y el vuelto que calcula el servidor y la registra", async () => {
    const fetchSimulado = simularApi((cuerpo) =>
      json(200, calculo(cuerpo.items[0].cantidad, cuerpo.montoRecibido)),
    );
    renderConProveedores(<PuntoDeVenta />);

    const agregar = await screen.findByRole("button", { name: /Agregar Torta Rogel \(Porción\)/ });
    await userEvent.click(agregar);
    await userEvent.click(agregar);
    const venta = screen.getByRole("complementary");
    // Subtotal y total.
    expect(await within(venta).findAllByText(/^\$\s6\.600$/, { selector: "dd" })).toHaveLength(2);

    await userEvent.click(within(venta).getByRole("radio", { name: "Efectivo" }));
    await userEvent.type(within(venta).getByLabelText(/^Dinero recibido/), "10000");
    expect(await within(venta).findByText(/^\$\s3\.400$/)).toBeInTheDocument();

    await userEvent.click(within(venta).getByRole("button", { name: "Confirmar y finalizar venta" }));
    expect(await screen.findByText(/La venta quedó registrada/)).toBeInTheDocument();
    expect(screen.getByText("Venta N° 7")).toBeInTheDocument();

    const registro = fetchSimulado.mock.calls.find(([url]) => url === "/api/punto-venta/ventas");
    expect(JSON.parse(registro?.[1]?.body as string)).toEqual({
      items: [{ modalidadId: "m1", cantidad: 2 }],
      totalInformado: 6600,
      cobro: { medioPago: "Efectivo", montoRecibido: 10000 },
    });
  });

  it("muestra junto a la línea el aviso de stock del servidor y no deja confirmar", async () => {
    simularApi(() =>
      json(422, {
        statusCode: 422,
        codigo: "REGLA_DE_NEGOCIO",
        errores: { "items.0.cantidad": ["No alcanza el stock de Torta Rogel: quedan 1 (porción) y la venta necesita 8."] },
        erroresGenerales: [],
      }),
    );
    renderConProveedores(<PuntoDeVenta />);

    await userEvent.click(await screen.findByRole("button", { name: /Agregar Torta Rogel \(Entera\)/ }));
    expect(await screen.findByText(/No alcanza el stock de Torta Rogel/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "QR" }));
    expect(screen.getByRole("button", { name: "Confirmar y finalizar venta" })).toBeDisabled();
  });
});
