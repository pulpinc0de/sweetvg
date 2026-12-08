import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampoRetiro } from "./CampoRetiro";

const dia = (fecha: string, horas = ["09:00"], horasPasadas: string[] = []) => ({ fecha, horas, horasPasadas });

interface Opciones {
  fecha?: string;
  hora?: string;
  error?: string;
  aclaracion?: string;
  deshabilitado?: boolean;
}

function dibujar(dias: ReturnType<typeof dia>[], { fecha = "", hora = "", ...resto }: Opciones = {}) {
  const alCambiar = vi.fn();
  render(
    <CampoRetiro
      etiqueta="Día y hora de retiro"
      dias={dias}
      hoy="2026-11-02"
      fecha={fecha}
      hora={hora}
      alCambiar={alCambiar}
      {...resto}
    />,
  );
  return alCambiar;
}

const campo = () => screen.getByRole("group", { name: "Día y hora de retiro" });

async function abrir() {
  await userEvent.click(campo());
  return screen.findByRole("dialog", { name: "Día y hora de retiro" });
}

const botonDelDia = (selector: HTMLElement, numero: number) =>
  within(selector).getByRole("gridcell", { name: String(numero) });

const opciones = (selector: HTMLElement, lista: "Horas" | "Minutos") =>
  within(within(selector).getByRole("listbox", { name: `Seleccionar ${lista}` }))
    .getAllByRole("option")
    .map((opcion) => opcion.textContent);

describe("CampoRetiro", () => {
  it("explica por qué hay días bloqueados con el texto del servidor, o con uno propio", () => {
    dibujar([dia("2026-11-02")], { aclaracion: "Una torta se pide con 4 días de anticipación." });

    expect(screen.getByText("Una torta se pide con 4 días de anticipación.")).toBeInTheDocument();
    expect(screen.queryByText("Los días en gris no están disponibles.")).not.toBeInTheDocument();
  });

  it("sin aclaración del servidor, avisa que los días en gris no se pueden elegir", () => {
    dibujar([dia("2026-11-02")]);

    expect(screen.getByText("Los días en gris no están disponibles.")).toBeInTheDocument();
  });

  it("solo deja elegir los días que ofrece el servidor y que tienen horas libres", async () => {
    dibujar([dia("2026-11-02", [], ["08:00"]), dia("2026-11-03"), dia("2026-11-05")]);
    const selector = await abrir();

    expect(botonDelDia(selector, 3)).toBeEnabled();
    expect(botonDelDia(selector, 5)).toBeEnabled();
    // Hoy ya no tiene horas libres y el 4 no se atiende.
    expect(botonDelDia(selector, 2)).toBeDisabled();
    expect(botonDelDia(selector, 4)).toBeDisabled();
  });

  it("con una anticipación larga, abre en el primer mes con días para elegir", async () => {
    dibujar([dia("2027-01-05"), dia("2027-01-06")]);
    const selector = await abrir();

    expect(within(selector).getByRole("grid", { name: "enero 2027" })).toBeInTheDocument();
  });

  it("si ya hay un retiro elegido, lo muestra a la argentina y abre en su mes", async () => {
    dibujar([dia("2026-11-02"), dia("2026-12-10")], { fecha: "2026-12-10", hora: "09:00" });

    expect(campo()).toHaveTextContent("10/12/2026 09:00");
    const selector = await abrir();
    expect(within(selector).getByRole("grid", { name: "diciembre 2026" })).toBeInTheDocument();
  });

  it("al elegir un día queda con su primer horario libre", async () => {
    const alCambiar = dibujar([dia("2026-11-02"), dia("2026-11-03", ["08:30", "09:00"])]);

    await userEvent.click(botonDelDia(await abrir(), 3));

    expect(alCambiar).toHaveBeenCalledWith("2026-11-03", "08:30");
  });

  it("al cambiar de día conserva la hora si ese día también la tiene", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["09:00"]), dia("2026-11-03", ["08:00", "09:00"])], {
      fecha: "2026-11-02",
      hora: "09:00",
    });

    await userEvent.click(botonDelDia(await abrir(), 3));

    expect(alCambiar).toHaveBeenCalledWith("2026-11-03", "09:00");
  });

  it("solo ofrece las horas y minutos libres del día: las que ya pasaron no aparecen", async () => {
    dibujar([dia("2026-11-02", ["08:30", "16:00"], ["07:00", "08:00"])], { fecha: "2026-11-02", hora: "08:30" });
    const selector = await abrir();

    expect(opciones(selector, "Horas")).toEqual(["08", "16"]);
    expect(opciones(selector, "Minutos")).toEqual(["30"]);
  });

  it("al cambiar de hora conserva los minutos si la otra hora los tiene; si no, toma el primero", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["09:00", "09:30", "10:30", "11:00"])], {
      fecha: "2026-11-02",
      hora: "09:30",
    });
    const selector = await abrir();

    await userEvent.click(within(selector).getByRole("option", { name: "10 horas" }));
    expect(alCambiar).toHaveBeenLastCalledWith("2026-11-02", "10:30");
    await userEvent.click(within(selector).getByRole("option", { name: "11 horas" }));
    expect(alCambiar).toHaveBeenLastCalledWith("2026-11-02", "11:00");
  });

  it("deja cambiar los minutos, con el paso que usen los horarios del servidor", async () => {
    const alCambiar = dibujar([dia("2026-11-02", ["09:00", "09:15"])], { fecha: "2026-11-02", hora: "09:00" });
    const selector = await abrir();

    await userEvent.click(within(selector).getByRole("option", { name: "15 minutos" }));

    expect(alCambiar).toHaveBeenCalledWith("2026-11-02", "09:15");
  });

  it("se cierra con Listo", async () => {
    dibujar([dia("2026-11-03")], { fecha: "2026-11-03", hora: "09:00" });
    const selector = await abrir();

    await userEvent.click(within(selector).getByRole("button", { name: "Listo" }));

    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("mientras está deshabilitado no se abre", async () => {
    dibujar([dia("2026-11-03")], { deshabilitado: true });

    await userEvent.click(campo());

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("muestra el error del servidor junto al campo", () => {
    dibujar([dia("2026-11-03")], { error: "Elegí un día." });

    expect(screen.getByRole("alert")).toHaveTextContent("Elegí un día.");
  });
});
