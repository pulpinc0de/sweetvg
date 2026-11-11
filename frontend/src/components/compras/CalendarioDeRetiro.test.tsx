import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CalendarioDeRetiro } from "./CalendarioDeRetiro";

const dia = (fecha: string, horas = ["09:00"]) => ({
  fecha,
  horas,
  horasPasadas: [],
});

function dibujar(dias: ReturnType<typeof dia>[], hoy = "2026-11-02", valor = "") {
  const alElegir = vi.fn();
  render(
    <CalendarioDeRetiro
      etiqueta="Día de retiro"
      dias={dias}
      hoy={hoy}
      valor={valor}
      alElegir={alElegir}
    />,
  );
  return alElegir;
}

describe("CalendarioDeRetiro", () => {
  it("abre en el mes de hoy cuando hoy hay lugar", () => {
    dibujar([dia("2026-11-02"), dia("2026-12-01")]);

    expect(screen.getByText("noviembre de 2026")).toBeInTheDocument();
  });

  it("con una anticipación larga, abre en el primer mes donde hay días para elegir", () => {
    // Hoy es noviembre, pero el primer día posible es en enero.
    dibujar([dia("2027-01-05"), dia("2027-01-06")]);

    expect(screen.getByText("enero de 2027")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /, 5 de enero de 2027/ })).toBeEnabled();
  });

  it("igual se puede volver al mes de hoy", async () => {
    dibujar([dia("2027-01-05")]);

    await userEvent.click(screen.getByRole("button", { name: "Mes anterior" }));

    expect(screen.getByText("noviembre de 2026")).toBeInTheDocument();
  });

  it("si ya hay un día elegido, abre en su mes", () => {
    dibujar([dia("2026-11-02"), dia("2026-12-10")], "2026-11-02", "2026-12-10");

    expect(screen.getByText("diciembre de 2026")).toBeInTheDocument();
  });
});
