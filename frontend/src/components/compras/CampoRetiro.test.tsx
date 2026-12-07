import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampoRetiro } from "./CampoRetiro";

const dia = (fecha: string, horas = ["09:00"], horasPasadas: string[] = []) => ({ fecha, horas, horasPasadas });

function dibujar(
  dias: ReturnType<typeof dia>[],
  { hoy = "2026-11-02", fecha = "", hora = "", error, aclaracion }: { hoy?: string; fecha?: string; hora?: string; error?: string; aclaracion?: string } = {},
) {
  const alCambiar = vi.fn();
  render(
    <CampoRetiro
      etiqueta="Día y hora de retiro"
      dias={dias}
      hoy={hoy}
      fecha={fecha}
      hora={hora}
      alCambiar={alCambiar}
      error={error}
      aclaracion={aclaracion}
    />,
  );
  return alCambiar;
}

async function abrir() {
  await userEvent.click(screen.getByLabelText("Día y hora de retiro"));
  return screen.findByRole("dialog");
}

const botonDelDia = (selector: HTMLElement, texto: string) =>
  within(selector).getByRole("button", { name: (accesible) => accesible.includes(` ${texto}`) });

describe("CampoRetiro", () => {
  it("antes de elegir muestra el marcador y la aclaración de los días en gris", () => {
    dibujar([dia("2026-11-02")]);

    expect(screen.getByRole("button", { name: "Día y hora de retiro" })).toHaveTextContent("dd/mm/aaaa hh:mm");
    expect(screen.getByText("Los días en gris no están disponibles.")).toBeInTheDocument();
  });

  it("explica por qué hay días bloqueados con el texto del servidor", () => {
    dibujar([dia("2026-11-02")], { aclaracion: "Una torta se pide con 4 días de anticipación." });

    expect(screen.getByLabelText("Día y hora de retiro")).toHaveAccessibleDescription(
      "Una torta se pide con 4 días de anticipación.",
    );
  });

  it("solo deja elegir los días que ofrece el servidor", async () => {
    dibujar([dia("2026-11-02"), dia("2026-11-03")]);
    const selector = await abrir();

    expect(botonDelDia(selector, "2 de noviembre de 2026")).toBeEnabled();
    expect(botonDelDia(selector, "3 de noviembre de 2026")).toBeEnabled();
    // Los días anteriores (pasados) y los que el servidor no ofrece quedan bloqueados.
    expect(botonDelDia(selector, "1 de noviembre de 2026")).toBeDisabled();
    expect(botonDelDia(selector, "4 de noviembre de 2026")).toBeDisabled();
    expect(botonDelDia(selector, "30 de noviembre de 2026")).toBeDisabled();
  });

  it("un día que ya no tiene horas libres no se puede elegir, ni siquiera hoy", async () => {
    dibujar([dia("2026-11-02", [], ["08:00", "16:00"]), dia("2026-11-03")]);
    const selector = await abrir();

    expect(botonDelDia(selector, "2 de noviembre de 2026")).toBeDisabled();
    expect(botonDelDia(selector, "3 de noviembre de 2026")).toBeEnabled();
  });

  it("abre en el mes de hoy cuando hoy hay lugar", async () => {
    dibujar([dia("2026-11-02"), dia("2026-12-01")]);
    const selector = await abrir();

    expect(within(selector).getByText(/^noviembre( de)? 2026$/)).toBeInTheDocument();
  });

  it("con una anticipación larga, abre en el primer mes con días para elegir y deja volver al mes de hoy", async () => {
    // Hoy es noviembre, pero el primer día posible es en enero.
    dibujar([dia("2027-01-05"), dia("2027-01-06")]);
    const selector = await abrir();

    expect(within(selector).getByText(/^enero( de)? 2027$/)).toBeInTheDocument();
    expect(botonDelDia(selector, "5 de enero de 2027")).toBeEnabled();

    await userEvent.click(within(selector).getByRole("button", { name: "Ir al mes anterior" }));
    expect(within(selector).getByText(/^diciembre( de)? 2026$/)).toBeInTheDocument();
  });

  it("si ya hay un día elegido, abre en su mes", async () => {
    dibujar([dia("2026-11-02"), dia("2026-12-10")], { fecha: "2026-12-10" });
    const selector = await abrir();

    expect(within(selector).getByText(/^diciembre( de)? 2026$/)).toBeInTheDocument();
  });

  it("elegir un día avisa el día y deja la hora vacía", async () => {
    const alCambiar = dibujar([dia("2026-11-02"), dia("2026-11-03")]);
    const selector = await abrir();
    expect(within(selector).getByText("Primero elegí un día.")).toBeInTheDocument();

    await userEvent.click(botonDelDia(selector, "3 de noviembre de 2026"));

    expect(alCambiar).toHaveBeenCalledWith("2026-11-03", "");
  });

  it("cambiar de día borra la hora elegida, pero volver a tocar el mismo día no", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["08:30"]), dia("2026-11-03")], {
      fecha: "2026-11-02",
      hora: "08:30",
    });
    const selector = await abrir();

    await userEvent.click(botonDelDia(selector, "2 de noviembre de 2026"));
    expect(alCambiar).not.toHaveBeenCalled();

    await userEvent.click(botonDelDia(selector, "3 de noviembre de 2026"));
    expect(alCambiar).toHaveBeenCalledWith("2026-11-03", "");
  });

  it("muestra las horas del día elegido y, al tocar una, elige su primer minuto libre", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["09:00", "09:30", "16:00"])], { fecha: "2026-11-02" });
    const selector = await abrir();
    const horas = within(selector).getByRole("group", { name: "Horas" });

    expect(within(horas).getAllByRole("button").map((boton) => boton.textContent)).toEqual(["09", "16"]);
    expect(within(selector).queryByRole("group", { name: "Minutos" })).not.toBeInTheDocument();

    await userEvent.click(within(horas).getByRole("button", { name: "09 horas" }));
    expect(alCambiar).toHaveBeenCalledWith("2026-11-02", "09:00");
  });

  it("con la hora elegida muestra sus minutos y deja cambiarlos", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["09:00", "09:30"])], { fecha: "2026-11-02", hora: "09:00" });
    const selector = await abrir();
    const minutos = within(selector).getByRole("group", { name: "Minutos" });

    expect(within(minutos).getByRole("button", { name: "00 minutos" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(within(minutos).getByRole("button", { name: "30 minutos" }));
    expect(alCambiar).toHaveBeenCalledWith("2026-11-02", "09:30");
  });

  it("al cambiar de hora conserva los minutos si la otra hora también los tiene", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["09:00", "09:30", "10:30", "11:00"])], {
      fecha: "2026-11-02",
      hora: "09:30",
    });
    const selector = await abrir();

    await userEvent.click(within(selector).getByRole("button", { name: "10 horas" }));
    expect(alCambiar).toHaveBeenLastCalledWith("2026-11-02", "10:30");
    await userEvent.click(within(selector).getByRole("button", { name: "11 horas" }));
    expect(alCambiar).toHaveBeenLastCalledWith("2026-11-02", "11:00");
  });

  it("las horas de hoy que ya pasaron se ven, pero bloqueadas y tachadas", async () => {
    // Hoy a las 08:00 ya pasó; quedan las 08:30 y las 16:00.
    const alCambiar = dibujar([dia("2026-11-02", ["08:30", "16:00"], ["08:00", "07:00"])], {
      fecha: "2026-11-02",
      hora: "08:30",
    });
    const selector = await abrir();

    const sinLugar = within(selector).getByRole("button", { name: "07 horas, ya pasó" });
    expect(sinLugar).toBeDisabled();
    expect(sinLugar).toHaveClass("line-through");
    // La 08 sigue disponible por las 08:30, pero su minuto 00 ya pasó.
    expect(within(selector).getByRole("button", { name: "08 horas" })).toBeEnabled();
    const pasado = within(selector).getByRole("button", { name: "00 minutos, ya pasó" });
    expect(pasado).toBeDisabled();
    expect(pasado).toHaveClass("line-through");

    await userEvent.click(sinLugar);
    await userEvent.click(pasado);
    expect(alCambiar).not.toHaveBeenCalled();
  });

  it("un día elegido que ya no tiene horas libres lo avisa", async () => {
    dibujar([dia("2026-11-02", [], ["08:00"])], { fecha: "2026-11-02" });
    const selector = await abrir();

    expect(within(selector).getByText("Ya no quedan horarios disponibles para este día.")).toBeInTheDocument();
    expect(within(selector).queryByRole("group", { name: "Horas" })).not.toBeInTheDocument();
  });

  it("muestra el retiro elegido a la argentina y se cierra con Listo", async () => {
    dibujar([dia("2026-11-03", ["09:00"])], { fecha: "2026-11-03", hora: "09:00" });

    expect(screen.getByRole("button", { name: "Día y hora de retiro: 03/11/2026 09:00" })).toHaveTextContent(
      "03/11/2026 09:00",
    );
    const selector = await abrir();
    await userEvent.click(within(selector).getByRole("button", { name: "Listo" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("con el día elegido pero sin hora, lo dice con un marcador", () => {
    dibujar([dia("2026-11-03")], { fecha: "2026-11-03" });

    expect(screen.getByRole("button", { name: "Día y hora de retiro: 03/11/2026 --:--" })).toBeInTheDocument();
  });

  it("muestra el error del servidor junto al campo", () => {
    dibujar([dia("2026-11-03")], { error: "Elegí un día." });

    expect(screen.getByRole("alert")).toHaveTextContent("Elegí un día.");
  });
});
