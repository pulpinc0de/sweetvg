import { render, screen } from "@testing-library/react";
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
});
