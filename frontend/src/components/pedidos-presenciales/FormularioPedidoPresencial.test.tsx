import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { elegirRetiro, renderConProveedores } from "@/test/utilidades";
import type { OpcionesPedidoPresencial } from "@/types/pedidos-presenciales";
import { FormularioPedidoPresencial } from "./FormularioPedidoPresencial";

const opciones = {
  tipos: [
    { valor: "Torta", etiqueta: "Solo torta", incluyeTorta: true, incluyeMesaDulce: false, anticipacionDias: 4 },
    { valor: "MesaDulce", etiqueta: "Solo mesa dulce", incluyeTorta: false, incluyeMesaDulce: true, anticipacionDias: 30 },
  ],
  cubiertas: [{ valor: "Crema", etiqueta: "Crema", precioPorKilo: 20000 }],
  formas: [{ valor: "Redonda", etiqueta: "Redonda" }],
  pesosPorPiso: [1, 2],
  sabores: [{ valor: "Chocolate", etiqueta: "Chocolate" }],
  rellenos: [{ valor: "DulceDeLeche", etiqueta: "Dulce de leche" }],
  mesaDulce: [],
  reglas: {
    maximoPisos: 5,
    pesoMinimoPorPisoKg: 1,
    pesoMaximoPorPisoKg: 10,
    pasoDePesoKg: 0.5,
    porcionesPorKilo: 10,
    cantidadMinimaMesaDulce: 6,
    multiploMesaDulce: 6,
    maximoImagenes: 5,
    tamanoMaximoImagenBytes: 1,
    porcentajeSena: 50,
  },
  textos: {
    avisoSena: "",
    avisoNoReintegro: "",
    plazoCancelacion: { Torta: "", MesaDulce: "", TortaConMesaDulce: "" },
    terminosMesaDulce: [],
  },
  valorHora: 4000,
  mediosDePago: [
    { valor: "Efectivo", etiqueta: "Efectivo" },
    { valor: "Transferencia", etiqueta: "Transferencia" },
    { valor: "QR", etiqueta: "QR" },
  ],
} as unknown as OpcionesPedidoPresencial;

const presupuesto = {
  pisos: [{ numeroPiso: 1, porciones: 20 }],
  pesoTotalKg: 2,
  porcionesTotales: 20,
  precioBaseTorta: 40000,
  items: [],
  subtotalMesaDulce: null,
  totalEstimado: 50000,
  senaEstimada: 25000,
  manoObra: 8000,
  subtotalEstimacion: 10000,
  total: 50000,
  sena: 25000,
  saldo: 25000,
  porcentajeSena: 50,
  valorHora: 4000,
};

const horarios = {
  hoy: "2026-11-02",
  fechaMinima: "2026-11-06",
  fechaMaxima: "2026-11-07",
  anticipacionDias: 4,
  anticipacionMaximaDias: 30,
  aclaracion: "Los días tachados no se pueden elegir.",
  dias: [{ fecha: "2026-11-06", horas: ["08:00", "08:30"], horasPasadas: [] }],
};

const cliente = { id: "c1", nombre: "Rocío", apellido: "Benítez", telefono: "3751401234", email: null, estado: "Activo" as const };

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

/** Responde según la ruta; `alRegistrar` decide la respuesta de guardar el pedido. */
function simularApi(
  alRegistrar: () => Response,
  capacidad: unknown = { alerta: false, mensaje: null },
  revisionDeArmado: unknown = { errores: {} },
) {
  const simulado = vi.fn<(url: string, opciones?: RequestInit) => Promise<Response>>((url) => {
    if (url.includes("/horarios-retiro")) return Promise.resolve(json(200, horarios));
    if (url.endsWith("/revisar-armado")) return Promise.resolve(json(200, revisionDeArmado));
    if (url.includes("/capacidad")) return Promise.resolve(json(200, capacidad));
    if (url.endsWith("/presupuesto")) return Promise.resolve(json(200, presupuesto));
    if (url === "/api/pedidos-presenciales") return Promise.resolve(alRegistrar());
    return Promise.resolve(json(404, {}));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

async function completarRetiroYCobro() {
  await elegirRetiro("2026-11-06", "08:30");
  await userEvent.click(screen.getByRole("radio", { name: "Efectivo" }));
  await userEvent.type(screen.getByLabelText(/^Dinero recibido/), "30.000");
}

afterEach(() => vi.unstubAllGlobals());

describe("FormularioPedidoPresencial", () => {
  it("muestra el precio que calcula el servidor, con la seña y el saldo", async () => {
    simularApi(() => json(201, {}));
    renderConProveedores(<FormularioPedidoPresencial cliente={cliente} opciones={opciones} alRegistrar={vi.fn()} />);

    const resumen = await screen.findByRole("region", { name: "Resumen" });
    expect(await within(resumen).findByText("Seña (50%) a cobrar ahora")).toBeInTheDocument();
    expect(within(resumen).getAllByText(/25\.000/)).toHaveLength(2);
    expect(screen.getByText(/la seña no se reintegra/)).toBeInTheDocument();
  });

  it("pide confirmación y envía la seña que vio el operador con el cobro en efectivo", async () => {
    const alRegistrar = vi.fn();
    const registro = { pedidoId: "p1", numeroPedido: 7, total: 50000, sena: 25000, saldo: 25000, cobro: {} };
    const fetchSimulado = simularApi(() => json(201, registro));
    renderConProveedores(<FormularioPedidoPresencial cliente={cliente} opciones={opciones} alRegistrar={alRegistrar} />);

    await screen.findByText("Seña (50%) a cobrar ahora");
    await completarRetiroYCobro();
    await userEvent.click(screen.getByRole("button", { name: "Cobrar la seña y guardar el pedido" }));

    const dialogo = await screen.findByRole("dialog", { name: "¿Confirmar pedido?" });
    expect(within(dialogo).getByText(/no se reintegra/)).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar cobro" }));

    await vi.waitFor(() => expect(alRegistrar).toHaveBeenCalledWith(registro));
    const llamada = fetchSimulado.mock.calls.find(([url]) => url === "/api/pedidos-presenciales");
    const cuerpo = JSON.parse(llamada?.[1]?.body as string);
    expect(cuerpo).toMatchObject({
      clienteId: "c1",
      fecha: "2026-11-06",
      hora: "08:30",
      montoSenaInformado: 25000,
      cobro: { medioPago: "Efectivo", montoRecibido: 30000 },
    });
  });

  it("avisa enseguida, sin registrar, si un piso pesa más que el de abajo", async () => {
    const aviso = "El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg).";
    const fetchSimulado = simularApi(() => json(201, {}), undefined, { errores: { "pisos.1.pesoKg": [aviso] } });
    renderConProveedores(<FormularioPedidoPresencial cliente={cliente} opciones={opciones} alRegistrar={vi.fn()} />);

    await userEvent.click(await screen.findByRole("button", { name: "Agregar un piso" }));
    await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 1/), "1");
    await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 2/), "2");

    expect(await screen.findByText(aviso)).toBeInTheDocument();
    expect(fetchSimulado.mock.calls.some(([url]) => url === "/api/pedidos-presenciales")).toBe(false);
  });

  it("muestra junto a cada campo lo que rechaza el servidor", async () => {
    simularApi(() =>
      json(422, {
        statusCode: 422,
        codigo: "DATOS_INVALIDOS",
        errores: {
          "cobro.montoRecibido": ["El dinero recibido no alcanza para cubrir el monto a cobrar."],
          tematica: ["Usá hasta 120 caracteres."],
        },
        erroresGenerales: [],
      }),
    );
    renderConProveedores(<FormularioPedidoPresencial cliente={cliente} opciones={opciones} alRegistrar={vi.fn()} />);

    await screen.findByText("Seña (50%) a cobrar ahora");
    await completarRetiroYCobro();
    await userEvent.click(screen.getByRole("button", { name: "Cobrar la seña y guardar el pedido" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirmar cobro" }));

    expect(await screen.findByText("El dinero recibido no alcanza para cubrir el monto a cobrar.")).toBeInTheDocument();
    expect(screen.getByText("Usá hasta 120 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("Revisá los campos marcados.")).toBeInTheDocument();
  });

  it("avisa si la semana del retiro se está llenando, sin bloquear", async () => {
    simularApi(() => json(201, {}), {
      alerta: true,
      mensaje: "La semana del 02/11 al 08/11 ya tiene 8 pedidos: con este serían 9.",
    });
    renderConProveedores(<FormularioPedidoPresencial cliente={cliente} opciones={opciones} alRegistrar={vi.fn()} />);

    await userEvent.click(await screen.findByLabelText("Día y hora de retiro"));
    const selector = await screen.findByRole("dialog");
    await userEvent.click(
      within(selector).getByRole("button", { name: (accesible) => accesible.includes(" 6 de noviembre de 2026") }),
    );
    expect(await screen.findByText(/ya tiene 8 pedidos/)).toBeInTheDocument();
  });
});
