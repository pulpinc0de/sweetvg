import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuroraTexto } from "./AuroraTexto";

describe("AuroraTexto", () => {
  it("muestra el texto una sola vez, como texto", () => {
    render(
      <h1>
        Pasteles para <AuroraTexto>cada ocasión</AuroraTexto>
      </h1>,
    );

    expect(screen.getByRole("heading")).toHaveTextContent("Pasteles para cada ocasión");
  });

  it("aplica el efecto y la velocidad que se le piden", () => {
    render(
      <AuroraTexto velocidad={2}>
        hola
      </AuroraTexto>,
    );

    const texto = screen.getByText("hola");
    expect(texto).toHaveClass("aurora-texto");
    expect(texto.style.animationDuration).toBe("5s");
  });
});
