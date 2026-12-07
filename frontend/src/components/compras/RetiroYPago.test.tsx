import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  elegirRetiro,
  errorDelServidor,
  renderConProveedores,
  simularRespuestas,
  volverConAtras,
} from "@/test/utilidades";
import { RetiroYPago } from "./RetiroYPago";

const horarios = {
  status: 200,
  cuerpo: {
    // Hoy es el lunes 2: la hora de las 08:00 ya pasó.
    hoy: "2026-11-02",
    dias: [
      { fecha: "2026-11-02", horas: ["08:30", "16:00"], horasPasadas: ["08:00"] },
      { fecha: "2026-11-03", horas: ["09:00"], horasPasadas: [] },
    ],
  },
};

const compraIniciada = {
  status: 200,
  cuerpo: {
    ventaId: "v1",
    numeroVenta: 7,
    urlPago: "https://mercadopago.example/checkout/abc",
  },
};

const carrito = {
  items: [
    {
      id: "i1",
      productoId: "p1",
      nombre: "Chocotorta",
      imagen: null,
      presentacion: "Porción",
      cantidad: 2,
      precioUnitario: 3500,
      subtotal: 7000,
      aviso: null,
    },
  ],
  cantidadTotal: 2,
  total: 7000,
};

const SIN_CUPON = { cupon: null, total: 7000, montoDescuento: 0, totalConCupon: 7000, aviso: null };

const CON_CUPON = {
  cupon: {
    codigo: "K7Q2MX9P",
    porcentaje: 10,
    vale: "tortas",
    vence: "2026-12-15T02:59:59.999Z",
    descripcion: "10% de descuento en tortas, hasta el lunes, 14 de diciembre de 2026",
  },
  total: 7000,
  montoDescuento: 700,
  totalConCupon: 6300,
  aviso: null,
};

/** Lo que contesta el servidor sobre el cupón del cliente (por defecto, que no tiene). */
let cuponDelCliente: unknown = SIN_CUPON;

/**
 * Las respuestas del servidor en orden, salvo la del cupón, que se contesta aparte: así las
 * llamadas que se revisan en cada prueba son las mismas que antes de que existiera el cupón.
 */
function simular(...respuestas: Parameters<typeof simularRespuestas>) {
  const cola = simularRespuestas(...respuestas);
  vi.stubGlobal(
    "fetch",
    vi.fn((ruta: string, opciones?: RequestInit) =>
      String(ruta).includes("compras/cupon")
        ? Promise.resolve(
            new Response(JSON.stringify(cuponDelCliente), {
              status: 200,
              headers: { "content-type": "application/json" },
            }),
          )
        : cola(ruta, opciones),
    ),
  );
  return cola;
}

function dibujar(hayAvisos = false) {
  const alRedirigir = vi.fn();
  renderConProveedores(<RetiroYPago carrito={carrito} hayAvisos={hayAvisos} alRedirigir={alRedirigir} />);
  return alRedirigir;
}

/** "Proceder al pago" pide confirmación; recién al confirmar se inicia la compra. */
async function confirmarPago() {
  await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));
  const dialogo = await screen.findByRole("dialog", { name: "¿Confirmar compra?" });
  await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar e ir a pagar" }));
  return dialogo;
}

const CAMPO = "Día y hora de retiro";

/** Elige el día (de noviembre de 2026) y la hora de retiro en el selector. */
const elegir = (dia: number, hora: string) => elegirRetiro(`2026-11-${String(dia).padStart(2, "0")}`, hora);

afterEach(() => vi.unstubAllGlobals());

describe("RetiroYPago", () => {
  it("muestra la carga y después el selector de día y hora, sin nada elegido", async () => {
    simular(horarios);
    dibujar();

    expect(screen.getByRole("status")).toHaveTextContent("Cargando los horarios");
    const campo = await screen.findByLabelText(CAMPO);

    expect(campo).toHaveTextContent("dd/mm/aaaa hh:mm");
    expect(screen.getByText(/no hacemos envíos/)).toBeInTheDocument();
  });

  it("solo ofrece los días del servidor y las horas de cada día, y las pasadas de hoy van bloqueadas", async () => {
    simular(horarios);
    dibujar();
    await userEvent.click(await screen.findByLabelText(CAMPO));
    const selector = await screen.findByRole("dialog");
    const dia = (texto: string) =>
      within(selector).getByRole("button", { name: (accesible) => accesible.includes(` ${texto} de noviembre de 2026`) });

    expect(dia("2")).toBeEnabled();
    expect(dia("3")).toBeEnabled();
    expect(dia("1")).toBeDisabled();
    expect(dia("4")).toBeDisabled();

    await userEvent.click(dia("2"));
    // Hoy a las 08:00 ya pasó: se ve bloqueada; quedan las 08:30 y las 16:00.
    expect(within(selector).getByRole("button", { name: "08 horas" })).toBeEnabled();
    expect(within(selector).getByRole("button", { name: "16 horas" })).toBeEnabled();
    await userEvent.click(within(selector).getByRole("button", { name: "08 horas" }));
    expect(within(selector).getByRole("button", { name: "00 minutos, ya pasó" })).toBeDisabled();
    expect(within(selector).getByRole("button", { name: "30 minutos" })).toHaveAttribute("aria-pressed", "true");
  });

  it("cambiar de día borra la hora elegida", async () => {
    simular(horarios);
    dibujar();
    await elegir(2, "16:00");
    expect(screen.getByLabelText(CAMPO)).toHaveTextContent("02/11/2026 16:00");

    await userEvent.click(screen.getByLabelText(CAMPO));
    const selector = await screen.findByRole("dialog");
    await userEvent.click(
      within(selector).getByRole("button", { name: (accesible) => accesible.includes(" 3 de noviembre de 2026") }),
    );

    expect(screen.getByLabelText(CAMPO)).toHaveTextContent("03/11/2026 --:--");
    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeDisabled();
  });

  it('"Proceder al pago" espera a que se elijan el día y la hora', async () => {
    simular(horarios);
    dibujar();
    const boton = await screen.findByRole("button", {
      name: "Proceder al pago",
    });
    expect(boton).toBeDisabled();

    await userEvent.click(screen.getByLabelText(CAMPO));
    const selector = await screen.findByRole("dialog");
    await userEvent.click(
      within(selector).getByRole("button", { name: (accesible) => accesible.includes(" 2 de noviembre de 2026") }),
    );
    expect(boton).toBeDisabled();

    await userEvent.click(within(selector).getByRole("button", { name: "16 horas" }));
    expect(boton).toBeEnabled();
  });

  it("envía el retiro elegido y lleva al cliente al checkout que indica el servidor", async () => {
    const simulado = simular(horarios, compraIniciada);
    const alRedirigir = dibujar();
    await elegir(2, "08:30");

    const dialogo = await confirmarPago();

    await waitFor(() =>
      expect(alRedirigir).toHaveBeenCalledWith("https://mercadopago.example/checkout/abc"),
    );
    const [ruta, opciones] = simulado.mock.calls[1];
    expect(ruta).toBe("/api/compras");
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(opciones.body)).toEqual({
      fecha: "2026-11-02",
      hora: "08:30",
      usarCupon: false,
    });
    // Mientras va a MercadoPago no se puede tocar nada más.
    expect(within(dialogo).getByRole("button", { name: "Yendo a MercadoPago…" })).toBeDisabled();
    expect(within(dialogo).getByRole("button", { name: "Volver" })).toBeDisabled();
    expect(screen.getByLabelText(CAMPO)).toBeDisabled();
  });

  it('si vuelve de MercadoPago con "atrás" sin pagar, puede seguir: nada queda trabado', async () => {
    const simulado = simular(horarios, compraIniciada, compraIniciada);
    const alRedirigir = dibujar();
    await elegir(2, "08:30");
    const dialogo = await confirmarPago();
    await waitFor(() => expect(alRedirigir).toHaveBeenCalledTimes(1));
    expect(within(dialogo).getByRole("button", { name: "Volver" })).toBeDisabled();

    volverConAtras();

    // La confirmación se cierra y queda lo que había elegido, listo para volver a intentar.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText(CAMPO)).toBeEnabled();
    expect(screen.getByLabelText(CAMPO)).toHaveTextContent("02/11/2026 08:30");
    await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));
    const otraVez = await screen.findByRole("dialog", { name: "¿Confirmar compra?" });
    expect(within(otraVez).getByRole("button", { name: "Volver" })).toBeEnabled();
    await userEvent.click(within(otraVez).getByRole("button", { name: "Confirmar e ir a pagar" }));
    await waitFor(() => expect(alRedirigir).toHaveBeenCalledTimes(2));
    expect(simulado.mock.calls.filter(([ruta]) => ruta === "/api/compras")).toHaveLength(2);
  });

  it("antes de pagar muestra el resumen de la compra y, si el cliente vuelve, no la inicia", async () => {
    const simulado = simular(horarios, compraIniciada);
    const alRedirigir = dibujar();
    await elegir(3, "09:00");

    await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));
    const dialogo = await screen.findByRole("dialog", { name: "¿Confirmar compra?" });
    expect(within(dialogo).getByText(/2 × Chocotorta/)).toBeInTheDocument();
    expect(within(dialogo).getByText("Total a pagar")).toBeInTheDocument();
    expect(within(dialogo).getAllByText(/^\$\s7\.000$/)).toHaveLength(2);
    expect(within(dialogo).getByText("martes, 3 de noviembre de 2026")).toBeInTheDocument();
    expect(within(dialogo).getByText("09:00 hs")).toBeInTheDocument();

    await userEvent.click(within(dialogo).getByRole("button", { name: "Volver" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(1);
    expect(alRedirigir).not.toHaveBeenCalled();
  });

  it("muestra el error del servidor sobre el día junto al calendario", async () => {
    simular(
      horarios,
      errorDelServidor(422, {
        errores: { fecha: ["Elegí un día en el que atendamos."] },
      }),
    );
    dibujar();
    await elegir(2, "08:30");

    await confirmarPago();

    expect(await screen.findByText("Elegí un día en el que atendamos.")).toBeInTheDocument();
  });

  it("muestra los errores del servidor junto a cada campo", async () => {
    simular(
      horarios,
      errorDelServidor(422, {
        errores: {
          hora: ["Elegí una hora dentro de nuestro horario de atención."],
        },
      }),
    );
    const alRedirigir = dibujar();
    await elegir(2, "08:30");

    await confirmarPago();

    expect(
      await screen.findByText("Elegí una hora dentro de nuestro horario de atención."),
    ).toBeInTheDocument();
    expect(alRedirigir).not.toHaveBeenCalled();
    // Se puede corregir y volver a intentar.
    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeEnabled();
  });

  it("muestra el error general del servidor (por ejemplo, un cambio de precio) y refresca el carrito", async () => {
    simular(
      horarios,
      errorDelServidor(409, {
        erroresGenerales: [
          "Cambió el precio de: Chocotorta (Porción). Revisá tu carrito antes de pagar.",
        ],
      }),
    );
    const alRedirigir = dibujar();
    await elegir(2, "08:30");

    await confirmarPago();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cambió el precio de: Chocotorta");
    expect(alRedirigir).not.toHaveBeenCalled();
  });

  it("si hay productos con problemas en el carrito, no deja pagar y lo explica", async () => {
    simular(horarios);
    dibujar(true);
    await elegir(2, "08:30");

    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeDisabled();
    expect(screen.getByText(/ajustá o sacá los productos marcados/)).toBeInTheDocument();
  });

  it("si no hay días para retirar, lo explica", async () => {
    simular({ status: 200, cuerpo: { hoy: "2026-11-02", dias: [] } });
    dibujar();

    expect(await screen.findByText("Por ahora no hay horarios de retiro")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Proceder al pago" })).not.toBeInTheDocument();
  });

  it("si falla la carga de horarios, muestra el motivo y permite reintentar", async () => {
    const simulado = simular(
      errorDelServidor(503, {
        codigo: "SERVICIO_NO_DISPONIBLE",
        erroresGenerales: ["No pudimos conectarnos."],
      }),
      horarios,
    );
    dibujar();

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos conectarnos.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByLabelText(CAMPO)).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });

  describe("con un cupón de la campaña", () => {
    afterEach(() => {
      cuponDelCliente = SIN_CUPON;
    });

    it("lo ofrece con el descuento que calcula el servidor y lo usa al pagar", async () => {
      cuponDelCliente = CON_CUPON;
      const simulado = simular(horarios, compraIniciada);
      const alRedirigir = dibujar();

      expect(await screen.findByText("Tenés un cupón: K7Q2MX9P")).toBeInTheDocument();
      expect(screen.getByLabelText(/Usar mi cupón en esta compra \(−\$\s700\)/)).toBeChecked();
      expect(screen.getByText(/Total con el cupón:/)).toHaveTextContent("$ 6.300");

      await elegir(2, "08:30");
      await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));
      const dialogo = await screen.findByRole("dialog", { name: "¿Confirmar compra?" });
      expect(within(dialogo).getByText("Cupón K7Q2MX9P")).toBeInTheDocument();
      expect(within(dialogo).getByText(/^\$\s6\.300$/)).toBeInTheDocument();
      await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar e ir a pagar" }));

      await waitFor(() => expect(alRedirigir).toHaveBeenCalled());
      const [, opciones] = simulado.mock.calls[1];
      expect(JSON.parse(opciones.body)).toMatchObject({ usarCupon: true });
    });

    it("si el cliente no lo quiere usar, paga el total sin descuento", async () => {
      cuponDelCliente = CON_CUPON;
      const simulado = simular(horarios, compraIniciada);
      dibujar();

      await userEvent.click(await screen.findByLabelText(/Usar mi cupón en esta compra/));
      await elegir(2, "08:30");
      await confirmarPago();

      await waitFor(() => expect(simulado).toHaveBeenCalledTimes(2));
      const [, opciones] = simulado.mock.calls[1];
      expect(JSON.parse(opciones.body)).toMatchObject({ usarCupon: false });
    });

    it("si no descuenta nada en este carrito, explica por qué y no lo ofrece", async () => {
      cuponDelCliente = {
        ...CON_CUPON,
        montoDescuento: 0,
        totalConCupon: 7000,
        aviso: "Tu cupón vale para tortas: agregá algún producto de esa categoría para usarlo.",
      };
      simular(horarios);
      dibujar();

      expect(await screen.findByText(/Tu cupón vale para tortas/)).toBeInTheDocument();
      expect(screen.queryByLabelText(/Usar mi cupón/)).not.toBeInTheDocument();
    });

    it("muestra junto al cupón el error que devuelve el servidor", async () => {
      cuponDelCliente = CON_CUPON;
      simular(
        horarios,
        errorDelServidor(422, {
          errores: { usarCupon: ["Ya no tenés un cupón disponible: vas a pagar sin el descuento."] },
        }),
      );
      dibujar();
      await screen.findByText("Tenés un cupón: K7Q2MX9P");
      await elegir(2, "08:30");
      await confirmarPago();

      expect(await screen.findByText(/Ya no tenés un cupón disponible/)).toBeInTheDocument();
    });
  });
});
