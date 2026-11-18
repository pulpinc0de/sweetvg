import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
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

/** El casillero de un día de noviembre de 2026 en el calendario. */
const casillero = (dia: number) =>
  screen.getByRole("button", {
    name: new RegExp(`, ${dia} de noviembre de 2026`),
  });

async function elegirDia(dia: number) {
  await userEvent.click(
    await screen.findByRole("button", {
      name: new RegExp(`, ${dia} de noviembre de 2026`),
    }),
  );
}

/** El botón de una hora de retiro. */
const botonDeHora = (hora: string) => screen.getByRole("button", { name: `${hora} hs` });

async function elegir(dia: number, hora: string) {
  await elegirDia(dia);
  await userEvent.click(botonDeHora(hora));
}

afterEach(() => vi.unstubAllGlobals());

describe("RetiroYPago", () => {
  it("muestra la carga y después un calendario donde solo se pueden elegir los días que ofrece el servidor", async () => {
    simularRespuestas(horarios);
    dibujar();

    expect(screen.getByRole("status")).toHaveTextContent("Cargando los horarios");
    await screen.findByRole("group", { name: "Día de retiro" });

    expect(screen.getByText("noviembre de 2026")).toBeInTheDocument();
    expect(casillero(2)).toBeEnabled();
    expect(casillero(3)).toBeEnabled();
    // Los días anteriores (pasados) y los que el servidor no ofrece quedan bloqueados.
    expect(casillero(1)).toBeDisabled();
    expect(casillero(4)).toBeDisabled();
    expect(casillero(30)).toBeDisabled();
    expect(screen.getByText(/no hacemos envíos/)).toBeInTheDocument();
  });

  it("hoy se marca y se puede elegir mientras queden horas, sin tacharlo", async () => {
    simularRespuestas(horarios);
    dibujar();
    await screen.findByRole("group", { name: "Día de retiro" });

    expect(casillero(2)).toBeEnabled();
    expect(casillero(2)).toHaveAccessibleName(/\(hoy\)/);
    expect(casillero(2)).not.toHaveClass("line-through");
    expect(casillero(4)).toHaveClass("line-through");
  });

  it("si hoy ya cerró, hoy sigue marcado (no tachado) pero no se puede elegir", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: {
        hoy: "2026-11-02",
        dias: [
          { fecha: "2026-11-02", horas: [], horasPasadas: ["08:00", "16:00"] },
          { fecha: "2026-11-03", horas: ["09:00"], horasPasadas: [] },
        ],
      },
    });
    dibujar();
    await screen.findByRole("group", { name: "Día de retiro" });

    expect(casillero(2)).toBeDisabled();
    expect(casillero(2)).toHaveAccessibleName(/ya no quedan horarios/);
    expect(casillero(2)).not.toHaveClass("line-through");
    expect(casillero(3)).toBeEnabled();
  });

  it("el calendario empieza el lunes y ubica el día 1 en su columna", async () => {
    simularRespuestas(horarios);
    dibujar();
    await screen.findByRole("group", { name: "Día de retiro" });

    // Noviembre de 2026 empieza en domingo: seis huecos y recién ahí el día 1.
    const celdas = screen
      .getByRole("group", { name: "Día de retiro" })
      .querySelectorAll(".grid > *");
    expect(celdas[7 + 6]).toHaveTextContent("1");
    expect(screen.getByTitle("lunes")).toHaveTextContent("Lun");
  });

  it("elegir un día lo marca y lo muestra escrito", async () => {
    simularRespuestas(horarios);
    dibujar();

    await elegirDia(3);

    expect(casillero(3)).toHaveAttribute("aria-pressed", "true");
    expect(casillero(2)).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("martes, 3 de noviembre de 2026")).toBeInTheDocument();
  });

  it("la hora se elige después del día, y muestra las horas de ese día", async () => {
    simularRespuestas(horarios);
    dibujar();
    await screen.findByRole("group", { name: "Día de retiro" });
    expect(screen.getByText("Primero elegí un día.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /hs$/ })).not.toBeInTheDocument();

    await elegirDia(2);

    expect(botonDeHora("08:30")).toBeEnabled();
    expect(botonDeHora("16:00")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "09:00 hs" })).not.toBeInTheDocument();

    // Cambiar de día borra la hora elegida.
    await userEvent.click(botonDeHora("16:00"));
    expect(botonDeHora("16:00")).toHaveAttribute("aria-pressed", "true");
    await elegirDia(3);
    expect(botonDeHora("09:00")).toHaveAttribute("aria-pressed", "false");
  });

  it("las horas de hoy que ya pasaron se ven, pero bloqueadas y tachadas", async () => {
    simularRespuestas(horarios);
    dibujar();
    await elegirDia(2);

    const pasada = screen.getByRole("button", { name: "08:00 hs, ya pasó" });
    expect(pasada).toBeDisabled();
    expect(pasada).toHaveClass("line-through");
    // Aparece primero, en su lugar del día.
    expect(screen.getAllByRole("button", { name: /hs/ })[0]).toBe(pasada);
    // No se puede elegir ni tocándola.
    await userEvent.click(pasada);
    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeDisabled();
  });

  it('"Proceder al pago" espera a que se elijan el día y la hora', async () => {
    simularRespuestas(horarios);
    dibujar();
    const boton = await screen.findByRole("button", {
      name: "Proceder al pago",
    });
    expect(boton).toBeDisabled();

    await elegirDia(2);
    expect(boton).toBeDisabled();

    await userEvent.click(botonDeHora("08:30"));
    expect(boton).toBeEnabled();
  });

  it("envía el retiro elegido y lleva al cliente al checkout que indica el servidor", async () => {
    const simulado = simularRespuestas(horarios, compraIniciada);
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
    });
    // Mientras va a MercadoPago no se puede tocar nada más.
    expect(within(dialogo).getByRole("button", { name: "Yendo a MercadoPago…" })).toBeDisabled();
    expect(within(dialogo).getByRole("button", { name: "Volver" })).toBeDisabled();
    expect(casillero(2)).toBeDisabled();
    expect(casillero(3)).toBeDisabled();
  });

  it("antes de pagar muestra el resumen de la compra y, si el cliente vuelve, no la inicia", async () => {
    const simulado = simularRespuestas(horarios, compraIniciada);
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
    simularRespuestas(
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
    simularRespuestas(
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
    simularRespuestas(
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
    simularRespuestas(horarios);
    dibujar(true);
    await elegir(2, "08:30");

    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeDisabled();
    expect(screen.getByText(/ajustá o sacá los productos marcados/)).toBeInTheDocument();
  });

  it("si no hay días para retirar, lo explica", async () => {
    simularRespuestas({ status: 200, cuerpo: { hoy: "2026-11-02", dias: [] } });
    dibujar();

    expect(await screen.findByText("Por ahora no hay horarios de retiro")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Proceder al pago" })).not.toBeInTheDocument();
  });

  it("si falla la carga de horarios, muestra el motivo y permite reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(503, {
        codigo: "SERVICIO_NO_DISPONIBLE",
        erroresGenerales: ["No pudimos conectarnos."],
      }),
      horarios,
    );
    dibujar();

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos conectarnos.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("group", { name: "Día de retiro" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
