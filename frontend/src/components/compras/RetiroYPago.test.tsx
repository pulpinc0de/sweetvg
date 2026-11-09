import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { RetiroYPago } from "./RetiroYPago";

const horarios = {
  status: 200,
  cuerpo: {
    dias: [
      { fecha: "2026-11-02", horas: ["08:00", "08:30", "16:00"] },
      { fecha: "2026-11-03", horas: ["09:00"] },
    ],
  },
};

const compraIniciada = {
  status: 200,
  cuerpo: { ventaId: "v1", numeroVenta: 7, urlPago: "https://mercadopago.example/checkout/abc" },
};

function dibujar(hayAvisos = false) {
  const alRedirigir = vi.fn();
  renderConProveedores(<RetiroYPago hayAvisos={hayAvisos} alRedirigir={alRedirigir} />);
  return alRedirigir;
}

async function elegir(dia: string, hora: string) {
  await userEvent.selectOptions(await screen.findByLabelText("Día de retiro"), dia);
  await userEvent.selectOptions(screen.getByLabelText("Hora de retiro"), hora);
}

afterEach(() => vi.unstubAllGlobals());

describe("RetiroYPago", () => {
  it("muestra la carga y después los días con el día de la semana", async () => {
    simularRespuestas(horarios);
    dibujar();

    expect(screen.getByRole("status")).toHaveTextContent("Cargando los horarios");
    const dia = await screen.findByLabelText("Día de retiro");

    expect(dia).toHaveTextContent("lun 02/11");
    expect(dia).toHaveTextContent("mar 03/11");
    expect(screen.getByText(/no hacemos envíos/)).toBeInTheDocument();
  });

  it("la hora se elige después del día, y solo muestra las horas de ese día", async () => {
    simularRespuestas(horarios);
    dibujar();
    const dia = await screen.findByLabelText("Día de retiro");
    const hora = screen.getByLabelText("Hora de retiro");
    expect(hora).toBeDisabled();

    await userEvent.selectOptions(dia, "2026-11-02");

    expect(hora).toBeEnabled();
    expect(hora).toHaveTextContent("08:30 hs");
    expect(hora).toHaveTextContent("16:00 hs");
    expect(hora).not.toHaveTextContent("09:00");

    // Cambiar de día borra la hora elegida.
    await userEvent.selectOptions(hora, "16:00");
    await userEvent.selectOptions(dia, "2026-11-03");
    expect(hora).toHaveValue("");
  });

  it('"Proceder al pago" espera a que se elijan el día y la hora', async () => {
    simularRespuestas(horarios);
    dibujar();
    const boton = await screen.findByRole("button", { name: "Proceder al pago" });
    expect(boton).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText("Día de retiro"), "2026-11-02");
    expect(boton).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText("Hora de retiro"), "08:30");
    expect(boton).toBeEnabled();
  });

  it("envía el retiro elegido y lleva al cliente al checkout que indica el servidor", async () => {
    const simulado = simularRespuestas(horarios, compraIniciada);
    const alRedirigir = dibujar();
    await elegir("2026-11-02", "08:30");

    await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));

    await waitFor(() =>
      expect(alRedirigir).toHaveBeenCalledWith("https://mercadopago.example/checkout/abc"),
    );
    const [ruta, opciones] = simulado.mock.calls[1];
    expect(ruta).toBe("/api/compras");
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(opciones.body)).toEqual({ fecha: "2026-11-02", hora: "08:30" });
    // Mientras va a MercadoPago no se puede tocar nada más.
    expect(screen.getByRole("button", { name: "Yendo a MercadoPago…" })).toBeDisabled();
    expect(screen.getByLabelText("Día de retiro")).toBeDisabled();
  });

  it("muestra los errores del servidor junto a cada campo", async () => {
    simularRespuestas(
      horarios,
      errorDelServidor(422, { errores: { hora: ["Elegí una hora dentro de nuestro horario de atención."] } }),
    );
    const alRedirigir = dibujar();
    await elegir("2026-11-02", "08:30");

    await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));

    expect(await screen.findByText("Elegí una hora dentro de nuestro horario de atención.")).toBeInTheDocument();
    expect(screen.getByLabelText("Hora de retiro")).toHaveAttribute("aria-invalid", "true");
    expect(alRedirigir).not.toHaveBeenCalled();
    // Se puede corregir y volver a intentar.
    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeEnabled();
  });

  it("muestra el error general del servidor (por ejemplo, un cambio de precio) y refresca el carrito", async () => {
    simularRespuestas(
      horarios,
      errorDelServidor(409, {
        erroresGenerales: ["Cambió el precio de: Chocotorta (Porción). Revisá tu carrito antes de pagar."],
      }),
    );
    const alRedirigir = dibujar();
    await elegir("2026-11-02", "08:30");

    await userEvent.click(screen.getByRole("button", { name: "Proceder al pago" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Cambió el precio de: Chocotorta");
    expect(alRedirigir).not.toHaveBeenCalled();
  });

  it("si hay productos con problemas en el carrito, no deja pagar y lo explica", async () => {
    simularRespuestas(horarios);
    dibujar(true);
    await elegir("2026-11-02", "08:30");

    expect(screen.getByRole("button", { name: "Proceder al pago" })).toBeDisabled();
    expect(screen.getByText(/ajustá o sacá los productos marcados/)).toBeInTheDocument();
  });

  it("si no hay días para retirar, lo explica", async () => {
    simularRespuestas({ status: 200, cuerpo: { dias: [] } });
    dibujar();

    expect(await screen.findByText("Por ahora no hay horarios de retiro")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Proceder al pago" })).not.toBeInTheDocument();
  });

  it("si falla la carga de horarios, muestra el motivo y permite reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(503, { codigo: "SERVICIO_NO_DISPONIBLE", erroresGenerales: ["No pudimos conectarnos."] }),
      horarios,
    );
    dibujar();

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos conectarnos.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByLabelText("Día de retiro")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
