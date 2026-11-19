import { render, screen } from "@testing-library/react";
import { Activity } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialogo } from "./Dialogo";

/** Una pantalla con su diálogo, como la deja Next.js al navegar: visible u oculta, sin desmontarla. */
function Pantalla({ modo, abierto = true }: { modo: "visible" | "hidden"; abierto?: boolean }) {
  return (
    <Activity mode={modo}>
      <Dialogo abierto={abierto} titulo="¿Crear la cuenta?" alCerrar={vi.fn()}>
        <p>Resumen</p>
      </Dialogo>
    </Activity>
  );
}

const elDialogo = () => screen.getByRole("dialog", { hidden: true });

describe("Dialogo", () => {
  it("se abre y se cierra según `abierto`", () => {
    const { rerender } = render(<Pantalla modo="visible" />);
    expect(elDialogo()).toHaveAttribute("open");

    rerender(<Pantalla modo="visible" abierto={false} />);
    expect(elDialogo()).not.toHaveAttribute("open");
  });

  it("se cierra cuando su pantalla queda oculta al navegar, para no bloquear la pantalla nueva", () => {
    const { rerender } = render(<Pantalla modo="visible" />);
    expect(elDialogo()).toHaveAttribute("open");

    rerender(<Pantalla modo="hidden" />);
    expect(elDialogo()).not.toHaveAttribute("open");
  });

  it("al volver a la pantalla se reabre si seguía pendiente", () => {
    const { rerender } = render(<Pantalla modo="visible" />);
    rerender(<Pantalla modo="hidden" />);
    rerender(<Pantalla modo="visible" />);
    expect(elDialogo()).toHaveAttribute("open");
  });

  it("se cierra si su pantalla se desmonta", () => {
    const { unmount, container } = render(<Pantalla modo="visible" />);
    const dialogo = container.querySelector("dialog")!;
    unmount();
    expect(dialogo).not.toHaveAttribute("open");
  });
});
