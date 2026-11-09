import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CampoContrasena, CampoTexto } from "./Campo";

describe("CampoTexto", () => {
  it("asocia la etiqueta con el campo", () => {
    render(<CampoTexto etiqueta="Correo electrónico" />);
    expect(screen.getByLabelText("Correo electrónico")).toBeInTheDocument();
  });

  it("muestra el error junto al campo y lo marca como inválido", () => {
    render(<CampoTexto etiqueta="Correo" error="Ingresá un correo electrónico válido." />);
    const campo = screen.getByLabelText("Correo");
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Ingresá un correo electrónico válido.",
    );
    expect(campo).toHaveAccessibleDescription("Ingresá un correo electrónico válido.");
  });

  it("sin error muestra la ayuda y no lo marca como inválido", () => {
    render(<CampoTexto etiqueta="Teléfono" ayuda="Con código de área." />);
    const campo = screen.getByLabelText("Teléfono");
    expect(campo).not.toHaveAttribute("aria-invalid");
    expect(campo).toHaveAccessibleDescription("Con código de área.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("indica visualmente los campos obligatorios", () => {
    render(<CampoTexto etiqueta="Nombre" required />);
    const campo = screen.getByLabelText(/Nombre/);
    expect(campo).toHaveAttribute("aria-required", "true");
    // La validación la hace el servidor: el navegador no debe mostrar sus propios globos.
    expect(campo).not.toHaveAttribute("required");
  });
});

describe("CampoContrasena", () => {
  it("oculta lo escrito y permite verlo con el botón", async () => {
    render(<CampoContrasena etiqueta="Contraseña" />);
    const campo = screen.getByLabelText("Contraseña");
    expect(campo).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(campo).toHaveAttribute("type", "text");

    await userEvent.click(screen.getByRole("button", { name: "Ocultar" }));
    expect(campo).toHaveAttribute("type", "password");
  });
});
