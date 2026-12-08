import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatearPrecio } from "@/lib/formatos";
import { NumberTicker } from "./number-ticker";

describe("NumberTicker", () => {
  it("el texto de la página es solo el número, también cuando cambia", () => {
    const { container, rerender } = render(<NumberTicker valor={9} />);
    expect(container).toHaveTextContent(/^9$/);

    rerender(<NumberTicker valor={10} />);
    expect(container).toHaveTextContent(/^10$/);
  });

  it("respeta el formato que se le pide", () => {
    const { container } = render(<NumberTicker valor={24000} formatear={formatearPrecio} />);

    expect(container.querySelector(".sr-only")?.textContent).toBe(formatearPrecio(24000));
  });
});
