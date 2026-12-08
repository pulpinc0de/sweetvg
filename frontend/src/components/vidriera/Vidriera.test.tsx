import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { Vidriera } from "./Vidriera";

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

const PRODUCTOS = [
  {
    id: "p1",
    nombre: "Chocotorta",
    unidadBase: "porción",
    stock: 4,
    escalas: [{ id: "e8", unidadesRinde: 8, tiempoElaboracionHoras: 1.5 }],
  },
];

function simularApi(alcanza: boolean) {
  const simulado = vi.fn((url: string) => {
    if (url.includes("produccion/productos")) return Promise.resolve(json(200, PRODUCTOS));
    if (url.includes("produccion/calcular")) {
      return Promise.resolve(
        json(200, {
          unidadesAAgregar: 8,
          sePuedeRegistrar: alcanza,
          insumos: [
            {
              insumoId: "i1",
              nombre: "Dulce de leche",
              unidad: "kg",
              necesario: 0.8,
              disponible: alcanza ? 5 : 0.5,
              alcanza,
              tieneVencidos: false,
            },
          ],
        }),
      );
    }
    return Promise.resolve(json(404, {}));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

async function calcular() {
  renderConProveedores(<Vidriera />);
  await userEvent.selectOptions(await screen.findByLabelText(/^Producto elaborado/), "p1");
  await userEvent.click(screen.getByRole("button", { name: "Ver qué se descuenta" }));
}

describe("Vidriera: registrar producción", () => {
  it("muestra lo que se suma y lo que se descuenta antes de confirmar", async () => {
    simularApi(true);
    await calcular();
    expect(await screen.findByText(/Se van a sumar/)).toHaveTextContent("8 porción");
    expect(screen.getByRole("button", { name: "Confirmar producción" })).toBeEnabled();
  });

  it("si un insumo no alcanza, lo marca y no deja confirmar", async () => {
    simularApi(false);
    await calcular();
    expect(await screen.findByText("No alcanza")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar producción" })).toBeDisabled();
  });
});
