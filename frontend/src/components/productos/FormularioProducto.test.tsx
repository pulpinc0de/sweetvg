import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularApi } from "@/test/utilidades";
import { FormularioProducto } from "./FormularioProducto";

const kg = { id: "kg", sigla: "kg" };
const opciones = {
  categorias: [{ id: "c1", nombre: "Tortas" }],
  insumos: [{ id: "i1", nombre: "Harina", precioVigente: 100, unidad: kg, unidadesPermitidas: [kg] }],
  productosParaComponer: [],
  costoManoObraHora: 3000,
  escalaMaximaMesaDulcePorDefecto: 60,
};

afterEach(() => vi.unstubAllGlobals());

describe("FormularioProducto: receta", () => {
  it("al elegir un insumo muestra su unidad ya puesta", async () => {
    simularApi({ "GET productos/opciones": opciones });
    renderConProveedores(<FormularioProducto alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await userEvent.selectOptions(await screen.findByLabelText(/^Insumo$/), "i1");

    expect(screen.getByLabelText(/^Unidad$/)).toHaveValue("kg");
  });
});
