import { describe, expect, it } from "vitest";
import {
  formatearDiaYHora,
  formatearFecha,
  formatearFechaLarga,
  formatearMesYAnio,
  formatearMomento,
  formatearPrecio,
} from "./formatos";

describe("formatearFecha", () => {
  it("da vuelta el orden sin depender de la zona horaria", () => {
    expect(formatearFecha("2026-01-31")).toBe("31/01/2026");
    expect(formatearFecha("2026-12-01")).toBe("01/12/2026");
  });

  it("muestra un guion cuando no hay fecha", () => {
    expect(formatearFecha(null)).toBe("—");
    expect(formatearFecha(undefined)).toBe("—");
    expect(formatearFecha("no es una fecha")).toBe("—");
  });

  it("permite elegir el texto cuando no hay fecha", () => {
    expect(formatearFecha(null, "Sin baja")).toBe("Sin baja");
  });
});

describe("formatearMomento", () => {
  it("muestra el momento en hora de Argentina (UTC-3)", () => {
    expect(formatearMomento("2026-01-31T21:30:00.000Z")).toBe("31/01/2026 18:30");
  });

  it("cruza el día correctamente", () => {
    expect(formatearMomento("2026-02-01T02:15:00.000Z")).toBe("31/01/2026 23:15");
  });

  it("muestra un guion si no hay momento o es inválido", () => {
    expect(formatearMomento(null)).toBe("—");
    expect(formatearMomento("ayer")).toBe("—");
  });
});

describe("formatearPrecio", () => {
  // Intl separa el signo con un espacio de no separación: se normaliza para comparar.
  const texto = (monto: number) => formatearPrecio(monto).replace(/\s/g, " ");

  it("usa punto para los miles y no muestra centavos cuando el precio es redondo", () => {
    expect(texto(24000)).toBe("$ 24.000");
  });

  it("muestra los centavos cuando el precio los tiene", () => {
    expect(texto(1250.5)).toBe("$ 1.250,50");
  });
});

describe("formatearFechaLarga", () => {
  it("escribe el día de la semana y el mes, sin correr la fecha por la zona horaria", () => {
    expect(formatearFechaLarga("2026-11-02")).toBe("lunes, 2 de noviembre de 2026");
    expect(formatearFechaLarga("2026-11-07")).toBe("sábado, 7 de noviembre de 2026");
  });

  it("si no es una fecha válida la devuelve tal cual", () => {
    expect(formatearFechaLarga("mañana")).toBe("mañana");
  });
});

describe("formatearMesYAnio", () => {
  it("escribe el mes y el año", () => {
    expect(formatearMesYAnio(2026, 11)).toBe("noviembre de 2026");
    expect(formatearMesYAnio(2027, 1)).toBe("enero de 2027");
  });
});

describe("formatearDiaYHora", () => {
  it("muestra el día de la semana, la fecha corta y la hora de Argentina", () => {
    // 13:30 UTC son las 10:30 en Argentina.
    expect(formatearDiaYHora("2026-11-17T13:30:00.000Z")).toBe("martes 17/11 a las 10:30");
  });

  it("sin momento, muestra el texto de vacío", () => {
    expect(formatearDiaYHora(null)).toBe("—");
  });
});
