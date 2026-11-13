import { describe, expect, it } from "vitest";
import { aDefinicion, sePuedeCalcular, valoresIniciales, type ValoresProducto } from "./definicion";

function torta(cambios: Partial<ValoresProducto> = {}): ValoresProducto {
  return {
    ...valoresIniciales(),
    nombre: "Chocotorta",
    categoriaId: "c1",
    unidadBase: "porción",
    porcentajeGastosIndirectos: "10",
    porcentajeMargen: "50",
    presentaciones: [{ nombre: "Entera", unidadesBase: "8", precioVenta: "24000,5" }],
    escalas: [
      {
        unidadesRinde: "8",
        tiempoElaboracionHoras: "1,5",
        insumos: [
          { insumoId: "harina", cantidad: "500", unidadMedidaId: "g" },
          { insumoId: "", cantidad: "", unidadMedidaId: "" },
        ],
      },
    ],
    referencia: "0",
    ...cambios,
  };
}

describe("definición del producto", () => {
  it("convierte los textos en números y marca la escala de referencia", () => {
    const definicion = aDefinicion(torta(), true);
    expect(definicion.presentaciones).toEqual([{ nombre: "Entera", unidadesBase: 8, precioVenta: 24000.5 }]);
    expect(definicion.escalas?.[0]).toMatchObject({
      unidadesRinde: 8,
      tiempoElaboracionHoras: 1.5,
      esReferencia: true,
    });
    // Al guardar se envía todo, también la línea vacía: el servidor indica qué falta.
    expect(definicion.escalas?.[0].insumos).toHaveLength(2);
    expect(definicion).not.toHaveProperty("componentes");
  });

  it("para el cálculo en vivo deja afuera las líneas a medio cargar y completa lo que falta", () => {
    const definicion = aDefinicion(torta({ nombre: "", categoriaId: "" }), false);
    expect(definicion.escalas?.[0].insumos).toEqual([
      { insumoId: "harina", cantidad: 500, unidadMedidaId: "g" },
    ]);
    expect(definicion.nombre).toBe("Producto nuevo");
    expect(definicion.categoriaId).not.toBe("");
  });

  it("solo calcula cuando la escala de referencia está completa", () => {
    expect(sePuedeCalcular(aDefinicion(torta(), false))).toBe(true);
    const sinHoras = torta();
    sinHoras.escalas[0].tiempoElaboracionHoras = "";
    expect(sePuedeCalcular(aDefinicion(sinHoras, false))).toBe(false);
  });

  it("una caja envía sus componentes e insumos adicionales en lugar de escalas", () => {
    const definicion = aDefinicion(
      torta({
        tipoProducto: "Compuesto",
        componentes: [{ productoId: "p1", cantidad: "2" }],
        insumosAdicionales: [{ insumoId: "caja", cantidad: "1", unidadMedidaId: "u" }],
      }),
      true,
    );
    expect(definicion).not.toHaveProperty("escalas");
    expect(definicion.componentes).toEqual([{ productoId: "p1", cantidad: 2 }]);
    expect(sePuedeCalcular(definicion)).toBe(true);
  });
});
