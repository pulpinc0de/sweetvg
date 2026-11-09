import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SelectorCantidad } from "./SelectorCantidad";

function dibujar(propiedades: Partial<Parameters<typeof SelectorCantidad>[0]> = {}) {
  const alCambiar = vi.fn();
  render(<SelectorCantidad valor={3} alCambiar={alCambiar} etiqueta="Chocotorta" {...propiedades} />);
  return alCambiar;
}

describe("SelectorCantidad", () => {
  it("+ y − piden una unidad más o menos", async () => {
    const alCambiar = dibujar();

    await userEvent.click(screen.getByRole("button", { name: "Agregar una unidad de Chocotorta" }));
    await userEvent.click(screen.getByRole("button", { name: "Descontar una unidad de Chocotorta" }));

    expect(alCambiar).toHaveBeenNthCalledWith(1, 4);
    expect(alCambiar).toHaveBeenNthCalledWith(2, 2);
  });

  it("no baja del mínimo", () => {
    dibujar({ valor: 1, minimo: 1 });
    expect(screen.getByRole("button", { name: /Descontar/ })).toBeDisabled();
  });

  it("con mínimo cero deja llegar a cero (el carrito pregunta si se saca el producto)", async () => {
    const alCambiar = dibujar({ valor: 1, minimo: 0 });

    await userEvent.click(screen.getByRole("button", { name: /Descontar/ }));

    expect(alCambiar).toHaveBeenCalledWith(0);
  });

  it("una cantidad escrita se confirma al terminar (Enter) y una sola vez", async () => {
    const alCambiar = dibujar();
    const campo = screen.getByRole("textbox", { name: "Cantidad de Chocotorta" });

    await userEvent.clear(campo);
    await userEvent.type(campo, "12{Enter}");

    expect(alCambiar).toHaveBeenCalledTimes(1);
    expect(alCambiar).toHaveBeenCalledWith(12);
  });

  it("también se confirma al salir del campo, y descarta lo que no es un número", async () => {
    const alCambiar = dibujar();
    const campo = screen.getByRole("textbox", { name: "Cantidad de Chocotorta" });

    await userEvent.clear(campo);
    await userEvent.type(campo, "abc");
    expect(campo).toHaveValue("");
    await userEvent.tab();

    // Vacío: no se pide nada y vuelve a mostrar el valor de antes.
    expect(alCambiar).not.toHaveBeenCalled();
    expect(campo).toHaveValue("3");
  });

  it("acota lo escrito al mínimo y al máximo, sin pedir nada si no cambia", async () => {
    const alCambiar = dibujar({ valor: 3, minimo: 1, maximo: 10 });
    const campo = screen.getByRole("textbox", { name: "Cantidad de Chocotorta" });

    await userEvent.clear(campo);
    await userEvent.type(campo, "99{Enter}");
    expect(alCambiar).toHaveBeenLastCalledWith(10);

    await userEvent.clear(campo);
    await userEvent.type(campo, "3{Enter}");
    expect(alCambiar).toHaveBeenCalledTimes(1);
  });

  it("deshabilitado no permite cambiar nada", () => {
    dibujar({ deshabilitado: true });
    expect(screen.getByRole("textbox")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Agregar una unidad/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Descontar/ })).toBeDisabled();
  });
});
