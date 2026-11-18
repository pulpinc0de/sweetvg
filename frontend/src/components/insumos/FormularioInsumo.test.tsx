import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { FormularioInsumo } from "./FormularioInsumo";

afterEach(() => vi.unstubAllGlobals());

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json" },
  });

const UNIDADES = [
  { id: "kg", nombre: "Kilogramo", sigla: "kg" },
  { id: "l", nombre: "Litro", sigla: "l" },
];
const PROVEEDORES = {
  items: [
    {
      id: "p1",
      nombre: "El Molino",
      contacto: null,
      email: "a@b.com",
      telefono: "1",
      activo: true,
    },
  ],
  total: 1,
  pagina: 1,
  limite: 100,
};

/** Responde según la ruta pedida; el envío del formulario devuelve `respuestaAlGuardar`. */
function simularApi(respuestaAlGuardar: () => Response) {
  const simulado = vi.fn((url: string, opciones?: RequestInit) => {
    if (url.includes("unidades-medida")) return Promise.resolve(json(200, UNIDADES));
    if (url.includes("proveedores")) return Promise.resolve(json(200, PROVEEDORES));
    if (opciones?.method === "POST") return Promise.resolve(respuestaAlGuardar());
    return Promise.resolve(json(404, {}));
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

function cuerpoEnviado(simulado: ReturnType<typeof simularApi>) {
  const envio = simulado.mock.calls.find(([, opciones]) => opciones?.method === "POST");
  return JSON.parse(envio![1]!.body as string) as Record<string, unknown>;
}

describe("FormularioInsumo", () => {
  it("envía el alta con la unidad, el proveedor y los umbrales escritos con coma", async () => {
    const alGuardar = vi.fn();
    const simulado = simularApi(() => json(201, { id: "i1" }));
    renderConProveedores(<FormularioInsumo alGuardar={alGuardar} alCancelar={vi.fn()} />);

    await userEvent.type(await screen.findByLabelText(/^Nombre/), "Harina 0000");
    await userEvent.selectOptions(screen.getByLabelText(/^Unidad de medida/), "kg");
    await userEvent.selectOptions(screen.getByLabelText(/^Proveedor principal/), "p1");
    await userEvent.click(screen.getByLabelText(/Es perecedero/));
    await userEvent.type(screen.getByLabelText(/^Stock mínimo/), "2,5");
    await userEvent.type(screen.getByLabelText(/^Stock máximo/), "10");
    await userEvent.click(screen.getByRole("button", { name: "Guardar insumo" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar insumo" }));

    await vi.waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(cuerpoEnviado(simulado)).toEqual({
      nombre: "Harina 0000",
      descripcion: "",
      unidadMedidaId: "kg",
      esPerecedero: true,
      proveedorPrincipalId: "p1",
      stockMinimo: 2.5,
      stockMaximo: 10,
    });
  });

  it("exige la unidad antes de enviar", async () => {
    const simulado = simularApi(() => json(201, { id: "i1" }));
    renderConProveedores(<FormularioInsumo alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await userEvent.type(await screen.findByLabelText(/^Nombre/), "Harina");
    await userEvent.click(screen.getByRole("button", { name: "Guardar insumo" }));

    expect(await screen.findByText("Elegí la unidad de medida.")).toBeInTheDocument();
    expect(simulado.mock.calls.some(([, opciones]) => opciones?.method === "POST")).toBe(false);
  });

  it("muestra junto al campo el error de umbrales que devuelve el servidor", async () => {
    simularApi(() =>
      json(422, {
        statusCode: 422,
        codigo: "REGLA_DE_NEGOCIO",
        errores: {
          stockMinimo: ["El stock mínimo tiene que ser menor que el máximo."],
        },
        erroresGenerales: [],
      }),
    );
    renderConProveedores(<FormularioInsumo alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    await userEvent.type(await screen.findByLabelText(/^Nombre/), "Harina");
    await userEvent.selectOptions(screen.getByLabelText(/^Unidad de medida/), "kg");
    await userEvent.type(screen.getByLabelText(/^Stock mínimo/), "10");
    await userEvent.type(screen.getByLabelText(/^Stock máximo/), "5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar insumo" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar insumo" }));

    expect(await screen.findByText("El stock mínimo tiene que ser menor que el máximo.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Stock mínimo/)).toHaveAttribute("aria-invalid", "true");
  });
});
