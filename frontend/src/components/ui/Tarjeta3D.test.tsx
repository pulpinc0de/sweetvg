import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Tarjeta3D } from "./Tarjeta3D";

afterEach(() => vi.unstubAllGlobals());

const caja = { left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) };

function dibujar() {
  const { container } = render(
    <Tarjeta3D>
      <p>contenido</p>
    </Tarjeta3D>,
  );
  const tarjeta = container.firstElementChild as HTMLElement;
  tarjeta.getBoundingClientRect = () => caja as DOMRect;
  return tarjeta;
}

describe("Tarjeta3D", () => {
  it("muestra su contenido tal cual", () => {
    dibujar();

    expect(screen.getByText("contenido")).toBeInTheDocument();
  });

  it("se inclina hacia donde apunta el mouse y vuelve a su lugar al salir", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const tarjeta = dibujar();

    // Esquina superior derecha: se inclina hacia arriba y hacia la derecha.
    fireEvent.pointerMove(tarjeta, { pointerType: "mouse", clientX: 200, clientY: 0 });
    expect(tarjeta.dataset.activa).toBe("true");
    expect(tarjeta.style.getPropertyValue("--rx")).toBe("11.00deg");
    expect(tarjeta.style.getPropertyValue("--ry")).toBe("11.00deg");

    fireEvent.pointerLeave(tarjeta);
    expect(tarjeta.dataset.activa).toBeUndefined();
    expect(tarjeta.style.getPropertyValue("--rx")).toBe("");
  });

  it("no reacciona al toque", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const tarjeta = dibujar();

    fireEvent.pointerMove(tarjeta, { pointerType: "touch", clientX: 10, clientY: 10 });

    expect(tarjeta.dataset.activa).toBeUndefined();
  });

  it("se queda quieta si se pidió reducir el movimiento", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const tarjeta = dibujar();

    fireEvent.pointerMove(tarjeta, { pointerType: "mouse", clientX: 10, clientY: 10 });

    expect(tarjeta.dataset.activa).toBeUndefined();
  });
});
