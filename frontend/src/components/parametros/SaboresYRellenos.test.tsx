import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { SaboresYRellenos } from "./SaboresYRellenos";

const opciones = [
  { id: "s1", tipo: "Sabor", nombre: "Chocolate", activo: true },
  { id: "s2", tipo: "Sabor", nombre: "Limón", activo: false },
  { id: "r1", tipo: "Relleno", nombre: "Dulce de leche", activo: true },
];

/** Cuántos insumos lleva la receta por kilo de cada opción. */
const resumen = [
  { ...opciones[0], cantidadDeInsumos: 2 },
  { ...opciones[1], cantidadDeInsumos: 0 },
  { ...opciones[2], cantidadDeInsumos: 0 },
];

const harina = {
  id: "i1",
  nombre: "Harina",
  unidad: { id: "kg", sigla: "kg" },
  unidadesPermitidas: [
    { id: "kg", sigla: "kg" },
    { id: "g", sigla: "g" },
  ],
};
const cacao = {
  id: "i2",
  nombre: "Cacao",
  unidad: { id: "kg", sigla: "kg" },
  unidadesPermitidas: [
    { id: "kg", sigla: "kg" },
    { id: "g", sigla: "g" },
  ],
};

const recetaDeChocolate = {
  opcion: opciones[0],
  insumos: [{ insumoId: "i1", nombre: "Harina", cantidad: 0.3, unidadMedidaId: "kg", sigla: "kg" }],
  insumosDisponibles: [cacao, harina],
};

type Respuesta = { status: number; cuerpo: unknown };
const json = ({ status, cuerpo }: Respuesta) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

/** Responde según la dirección y el método: la pantalla pide varias cosas a la vez. */
function simularServidor(cambios: { crear?: Respuesta; guardarReceta?: Respuesta } = {}) {
  const simulado = vi.fn((url: string, init?: RequestInit) => {
    const metodo = init?.method ?? "GET";
    if (url.endsWith("/configuracion/opciones-torta") && metodo === "POST") {
      return Promise.resolve(
        json(cambios.crear ?? { status: 201, cuerpo: { id: "s3", tipo: "Sabor", nombre: "Red velvet", activo: true } }),
      );
    }
    if (url.endsWith("/configuracion/opciones-torta")) return Promise.resolve(json({ status: 200, cuerpo: opciones }));
    if (url.endsWith("/recetas-torta")) return Promise.resolve(json({ status: 200, cuerpo: resumen }));
    if (url.endsWith("/recetas-torta/s1") && metodo === "PUT") {
      return Promise.resolve(json(cambios.guardarReceta ?? { status: 200, cuerpo: recetaDeChocolate }));
    }
    if (url.endsWith("/recetas-torta/s1")) return Promise.resolve(json({ status: 200, cuerpo: recetaDeChocolate }));
    return Promise.resolve(json({ status: 404, cuerpo: {} }));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

const pedidosA = (simulado: ReturnType<typeof simularServidor>, final: string, metodo: string) =>
  simulado.mock.calls.filter(([url, init]) => url.endsWith(final) && (init?.method ?? "GET") === metodo);

afterEach(() => vi.unstubAllGlobals());

describe("SaboresYRellenos", () => {
  it("muestra los sabores y los rellenos, con los desactivados marcados", async () => {
    simularServidor();
    renderConProveedores(<SaboresYRellenos />);

    expect(await screen.findByText("Chocolate")).toBeInTheDocument();
    expect(screen.getByText("Dulce de leche")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reactivar Limón" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Desactivar Chocolate" })).toBeInTheDocument();
  });

  it("agrega un sabor nuevo", async () => {
    const simulado = simularServidor();
    renderConProveedores(<SaboresYRellenos />);

    await userEvent.type(await screen.findByLabelText("Nuevo sabor"), "Red velvet");
    await userEvent.click(
      within(screen.getByLabelText("Nuevo sabor").closest("form")!).getByRole("button", { name: "Agregar" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Sí, agregar" }));

    expect(await screen.findByText("Se agregó Red velvet.")).toBeInTheDocument();
    const [[, envio]] = pedidosA(simulado, "/configuracion/opciones-torta", "POST");
    expect(JSON.parse(envio?.body as string)).toEqual({ tipo: "Sabor", nombre: "Red velvet" });
  });

  it("muestra junto al campo el error del servidor si el nombre ya existe", async () => {
    simularServidor({
      crear: {
        status: 422,
        cuerpo: {
          statusCode: 422,
          codigo: "DATOS_INVALIDOS",
          errores: { nombre: ['Ya existe "Chocolate".'] },
          erroresGenerales: [],
        },
      },
    });
    renderConProveedores(<SaboresYRellenos />);

    await userEvent.type(await screen.findByLabelText("Nuevo sabor"), "chocolate");
    await userEvent.click(
      within(screen.getByLabelText("Nuevo sabor").closest("form")!).getByRole("button", { name: "Agregar" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Sí, agregar" }));

    expect(await screen.findByText('Ya existe "Chocolate".')).toBeInTheDocument();
  });

  it("dice cuáles tienen receta por kilo y cuáles no", async () => {
    simularServidor();
    renderConProveedores(<SaboresYRellenos />);

    expect(await screen.findByRole("button", { name: "Receta por kilo de Chocolate" })).toHaveTextContent(
      "Receta (2 insumos)",
    );
    expect(screen.getByRole("button", { name: "Receta por kilo de Dulce de leche" })).toHaveTextContent(
      "Cargar receta",
    );
    expect(screen.getAllByText("Sin receta")).toHaveLength(2);
  });

  it("edita la receta por kilo: agrega un insumo con su unidad y la guarda", async () => {
    const simulado = simularServidor();
    renderConProveedores(<SaboresYRellenos />);

    await userEvent.click(await screen.findByRole("button", { name: "Receta por kilo de Chocolate" }));
    const dialogo = await screen.findByRole("dialog", { name: "Receta por kilo: Chocolate" });
    expect(await within(dialogo).findByLabelText("Insumo 1")).toHaveValue("i1");
    expect(within(dialogo).getByLabelText("Cantidad del insumo 1")).toHaveValue("0,3");

    await userEvent.click(within(dialogo).getByRole("button", { name: "Agregar insumo" }));
    await userEvent.selectOptions(within(dialogo).getByLabelText("Insumo 2"), "i2");
    await userEvent.type(within(dialogo).getByLabelText("Cantidad del insumo 2"), "80");
    await userEvent.selectOptions(within(dialogo).getByLabelText("Unidad del insumo 2"), "g");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Guardar receta" }));

    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const [[, envio]] = pedidosA(simulado, "/recetas-torta/s1", "PUT");
    expect(JSON.parse(envio?.body as string)).toEqual({
      insumos: [
        { insumoId: "i1", cantidad: 0.3, unidadMedidaId: "kg" },
        { insumoId: "i2", cantidad: 80, unidadMedidaId: "g" },
      ],
    });
  });

  it("muestra junto a cada insumo lo que rechaza el servidor, sin cerrar", async () => {
    simularServidor({
      guardarReceta: {
        status: 422,
        cuerpo: {
          statusCode: 422,
          codigo: "DATOS_INVALIDOS",
          errores: { "insumos.0.unidadMedidaId": ["Harina se mide en kg: usá esa unidad o su equivalente."] },
          erroresGenerales: [],
        },
      },
    });
    renderConProveedores(<SaboresYRellenos />);

    await userEvent.click(await screen.findByRole("button", { name: "Receta por kilo de Chocolate" }));
    const dialogo = await screen.findByRole("dialog");
    await within(dialogo).findByLabelText("Insumo 1");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Guardar receta" }));

    expect(
      await within(dialogo).findByText("Harina se mide en kg: usá esa unidad o su equivalente."),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText("Revisá los insumos marcados.")).toBeInTheDocument();
  });
});
