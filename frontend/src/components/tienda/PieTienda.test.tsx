import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PieTienda } from "./PieTienda";

describe("PieTienda", () => {
  it("ofrece el acceso del personal hacia el ingreso del panel", () => {
    render(<PieTienda />);
    expect(screen.getByRole("link", { name: "Soy parte de la empresa" })).toHaveAttribute(
      "href",
      "/panel/ingresar",
    );
  });

  it("muestra WhatsApp, Instagram, Facebook y la dirección", () => {
    render(<PieTienda />);
    const contacto = screen.getByText("Contacto").parentElement as HTMLElement;

    expect(within(contacto).getByText("(3751) 000-0000")).toBeInTheDocument();
    expect(within(contacto).getByText("@sweetvg")).toBeInTheDocument();
    expect(within(contacto).getByText("SweetVG")).toBeInTheDocument();
    expect(within(contacto).getByText("Av. Libertad 1234, Eldorado, Misiones")).toBeInTheDocument();
    expect(within(contacto).getByText("WhatsApp:")).toBeInTheDocument();
  });

  it("lleva a las secciones de la tienda", () => {
    render(<PieTienda />);
    const secciones = screen.getByRole("navigation", { name: "Secciones del pie" });

    expect(within(secciones).getByRole("link", { name: "Nosotros" })).toHaveAttribute("href", "/#nosotros");
    expect(within(secciones).getByRole("link", { name: "Tortas personalizadas" })).toHaveAttribute("href", "/tortas");
  });
});
