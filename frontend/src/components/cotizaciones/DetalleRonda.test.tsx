import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { DetalleRonda } from "./DetalleRonda";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "r1" }) }));

const solicitud = (cambios = {}) => ({
  id: "s1",
  numeroSdc: 12,
  proveedor: "El Molino",
  emailDestino: "ventas@molino.test",
  estado: "Respondida",
  estadoEtiqueta: "Respondida",
  fechaVencimiento: "2026-11-22T13:00:00.000Z",
  fechaRespuesta: "2026-11-20T15:00:00.000Z",
  fechaEncargo: null,
  totalEncargado: 30000,
  calificacion: null,
  promedioProveedor: null,
  puedeReenviarEnlace: false,
  puedeCalificar: false,
  ...cambios,
});

const ronda = (cambios = {}) => ({
  id: "r1",
  numero: 4,
  fechaCreacion: "2026-11-20T12:00:00.000Z",
  fechaCierre: "2026-11-20T16:00:00.000Z",
  estado: "Cerrada",
  estadoEtiqueta: "Para encargar",
  proveedores: 2,
  respondieron: 2,
  insumos: [
    {
      insumoId: "i1",
      nombre: "Harina",
      unidad: "kg",
      cantidadSolicitada: 50,
      ofertas: [
        {
          solicitudId: "s1",
          proveedor: "El Molino",
          respondio: true,
          precioUnitario: 1000,
          cantidadOfrecida: 30,
          calificacion: 4.33,
          cantidadEncargada: 30,
        },
        {
          solicitudId: "s2",
          proveedor: "Norte",
          respondio: true,
          precioUnitario: 1200,
          cantidadOfrecida: 100,
          calificacion: null,
          cantidadEncargada: 20,
        },
      ],
      faltante: 0,
    },
    {
      insumoId: "i2",
      nombre: "Azúcar",
      unidad: "kg",
      cantidadSolicitada: 20,
      ofertas: [
        {
          solicitudId: "s1",
          proveedor: "El Molino",
          respondio: true,
          precioUnitario: null,
          cantidadOfrecida: 0,
          calificacion: 4.33,
          cantidadEncargada: null,
        },
      ],
      faltante: 20,
    },
  ],
  solicitudes: [
    solicitud(),
    solicitud({ id: "s2", numeroSdc: 13, proveedor: "Norte", totalEncargado: 24000 }),
  ],
  acciones: { cerrar: false, encargar: true },
  avisos: [],
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe("DetalleRonda", () => {
  it("compara a los proveedores por insumo y marca a quién se le encarga cada parte", async () => {
    simularRespuestas({ status: 200, cuerpo: ronda() });
    renderConProveedores(<DetalleRonda id="r1" />);

    expect(await screen.findByRole("heading", { name: "Cotización N° 4" })).toBeInTheDocument();
    const harina = screen.getByRole("region", { name: "Harina" });
    const filas = within(harina).getAllByRole("row");
    expect(filas[1]).toHaveTextContent(/El Molino.*1\.000.*30 kg.*4,33 de 5 estrellas.*30 kg/);
    expect(filas[2]).toHaveTextContent(/Norte.*1\.200.*100 kg.*Sin calificar.*20 kg/);
    const azucar = screen.getByRole("region", { name: "Azúcar" });
    expect(within(azucar).getByText("No lo tiene")).toBeInTheDocument();
    expect(within(azucar).getByText("Nadie lo cotizó: hay que comprarlo por otro lado.")).toBeInTheDocument();
  });

  it("encargar pide confirmación con lo que se le encarga a cada uno", async () => {
    const simulado = simularRespuestas(
      { status: 200, cuerpo: ronda() },
      {
        status: 200,
        cuerpo: ronda({ estado: "Encargada", estadoEtiqueta: "Encargada", acciones: { cerrar: false, encargar: false } }),
      },
    );
    renderConProveedores(<DetalleRonda id="r1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Encargar" }));
    const dialogo = screen.getByRole("dialog", { name: "¿Encargar a los proveedores que ganaron?" });
    expect(dialogo).toHaveTextContent(/El Molino: \$\s?30\.000/);
    expect(dialogo).toHaveTextContent(/Norte: \$\s?24\.000/);
    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, encargar" }));

    expect(await screen.findByText("Encargada")).toBeInTheDocument();
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toBe("/api/cotizaciones/rondas/r1/encargar");
    expect(opciones.method).toBe("POST");
  });

  it("califica un encargo con estrellas: despacho, precio y calidad", async () => {
    const simulado = simularRespuestas(
      {
        status: 200,
        cuerpo: ronda({
          estado: "Encargada",
          acciones: { cerrar: false, encargar: false },
          solicitudes: [solicitud({ fechaEncargo: "2026-11-20T17:00:00.000Z", puedeCalificar: true })],
        }),
      },
      { status: 200, cuerpo: ronda() },
    );
    renderConProveedores(<DetalleRonda id="r1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Calificar el encargo" }));
    const dialogo = screen.getByRole("dialog", { name: "Calificar a El Molino" });
    const criterio = (nombre: string) => within(within(dialogo).getByRole("group", { name: nombre }));
    await userEvent.click(criterio("Velocidad de despacho").getByRole("radio", { name: "5 de 5 estrellas" }));
    await userEvent.click(criterio("Precio").getByRole("radio", { name: "3 de 5 estrellas" }));
    await userEvent.click(criterio("Calidad").getByRole("radio", { name: "1 de 5 estrellas" }));
    await userEvent.click(within(dialogo).getByRole("button", { name: "Guardar calificación" }));

    await vi.waitFor(() => expect(simulado).toHaveBeenCalledTimes(2));
    const [ruta, opciones] = simulado.mock.calls[1] as [string, RequestInit];
    expect(ruta).toBe("/api/cotizaciones/solicitudes/s1/calificar");
    expect(JSON.parse(opciones.body as string)).toEqual({ despacho: 5, precio: 3, calidad: 1 });
  });

  it("abierta, deja cerrarla antes y reenviar el enlace a quien no respondió", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: ronda({
        estado: "Abierta",
        estadoEtiqueta: "Esperando precios",
        fechaCierre: null,
        acciones: { cerrar: true, encargar: false },
        solicitudes: [
          solicitud({
            estado: "Enviada",
            estadoEtiqueta: "Enviada",
            fechaRespuesta: null,
            totalEncargado: null,
            puedeReenviarEnlace: true,
          }),
        ],
      }),
    });
    renderConProveedores(<DetalleRonda id="r1" />);

    expect(await screen.findByRole("button", { name: "Cerrar ahora" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Encargar" })).toBeNull();
    expect(screen.getByText(/Puede responder hasta el 22\/11\/2026 10:00 hs/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reenviar el enlace" }));
    expect(screen.getByRole("dialog", { name: "¿Reenviar el enlace a El Molino?" })).toHaveTextContent(
      "El enlace anterior deja de servir.",
    );
  });
});
