import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { InvitacionFinal } from "./InvitacionFinal";
import { InvitacionTortas } from "./InvitacionTortas";
import { ListaMasVendidos } from "./ListaMasVendidos";
import { MuestraDeVidriera } from "./MuestraDeVidriera";
import { PortadaInicio } from "./PortadaInicio";

// Quién tiene la sesión se cambia en cada prueba.
const sesion = vi.hoisted(() => ({ data: null as unknown, isPending: false }));
vi.mock("@/hooks/useSesion", () => ({ useSesion: () => sesion }));

const producto = (id: string, nombre: string, cambios = {}) => ({
  id,
  nombre,
  descripcion: null,
  imagenes: [],
  disponible: null,
  presentaciones: [{ id: `m-${id}`, nombre: "Unidad", precio: null, disponible: null }],
  ...cambios,
});

const categoria = (id: string, nombre: string, productos: unknown[]) => ({
  id,
  nombre,
  descripcion: null,
  productos,
});

beforeEach(() => {
  sesion.data = null;
  sesion.isPending = false;
});
afterEach(() => vi.unstubAllGlobals());

describe("PortadaInicio", () => {
  it("invita a ver la vidriera o a pedir una torta personalizada", () => {
    render(<PortadaInicio />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pasteles deliciosos para cada ocasión");
    expect(screen.getByRole("link", { name: "Ver vidriera" })).toHaveAttribute("href", "/vidriera");
    expect(screen.getByRole("link", { name: "Torta personalizada" })).toHaveAttribute("href", "/pedir-torta");
  });
});

describe("InvitacionFinal e InvitacionTortas", () => {
  it("el final de la portada lleva a la pantalla de tortas", () => {
    render(<InvitacionFinal />);

    expect(screen.getByRole("link", { name: /Descubrir tortas/ })).toHaveAttribute("href", "/tortas");
  });

  it("la pantalla de tortas invita a pedir la torta o la mesa dulce", () => {
    render(<InvitacionTortas />);

    expect(screen.getByText("Contanos la fecha y cómo imaginás tu torta.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Torta personalizada/ })).toHaveAttribute("href", "/pedir-torta");
    expect(screen.getByRole("link", { name: "Armá tu mesa dulce" })).toHaveAttribute("href", "/pedir-mesa-dulce");
  });
});

describe("MuestraDeVidriera", () => {
  it("muestra un producto de cada categoría, hasta cuatro", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: {
        conPrecios: false,
        categorias: [
          categoria("c1", "Tartas", [producto("p1", "Tarta de limón"), producto("p2", "Tarta de frutilla")]),
          categoria("c2", "Medialunas", [producto("p3", "Medialunas de manteca")]),
          categoria("c3", "Tortas", [producto("p4", "Chocotorta")]),
          categoria("c4", "Packs", [producto("p5", "Pack desayuno")]),
          categoria("c5", "Cajas", [producto("p6", "Caja dulce")]),
        ],
        categoriasDisponibles: [],
      },
    });
    renderConProveedores(<MuestraDeVidriera />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando la vidriera");
    expect(await screen.findByRole("heading", { name: "Tarta de limón" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Tarta de frutilla" })).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(screen.queryByRole("heading", { name: "Caja dulce" })).toBeNull();
    expect(screen.getByRole("link", { name: /Ver todo/ })).toHaveAttribute("href", "/vidriera");
    expect(screen.getByText(/Para ver precios y disponibilidad/)).toBeInTheDocument();
  });

  it("sin productos lo dice", async () => {
    simularRespuestas({ status: 200, cuerpo: { conPrecios: false, categorias: [], categoriasDisponibles: [] } });
    renderConProveedores(<MuestraDeVidriera />);

    expect(await screen.findByText("Todavía no hay productos en la vidriera.")).toBeInTheDocument();
  });

  it("si falla, muestra el error y permite reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["Ocurrió un problema."] }),
      { status: 200, cuerpo: { conPrecios: false, categorias: [categoria("c1", "Tartas", [producto("p1", "Tarta")])], categoriasDisponibles: [] } },
    );
    renderConProveedores(<MuestraDeVidriera />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Ocurrió un problema.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("heading", { name: "Tarta" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });

  it("a un cliente no le avisa que ingrese", async () => {
    sesion.data = { id: "u1", rol: "Cliente" };
    simularRespuestas({
      status: 200,
      cuerpo: { conPrecios: true, categorias: [categoria("c1", "Tartas", [producto("p1", "Tarta")])], categoriasDisponibles: [] },
    });
    renderConProveedores(<MuestraDeVidriera />);

    await screen.findByRole("heading", { name: "Tarta" });
    expect(screen.queryByText(/Para ver precios y disponibilidad/)).toBeNull();
  });
});

describe("ListaMasVendidos", () => {
  it("muestra los productos en el orden que manda el servidor, con su puesto", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: { conPrecios: false, productos: [producto("p2", "Alfajores"), producto("p1", "Medialunas")] },
    });
    renderConProveedores(<ListaMasVendidos />);

    const titulos = await screen.findAllByRole("heading");
    expect(titulos.map((titulo) => titulo.textContent)).toEqual(["Alfajores", "Medialunas"]);
    expect(screen.getAllByText(/Puesto/).map((puesto) => puesto.parentElement?.textContent)).toEqual([
      "Puesto 1",
      "Puesto 2",
    ]);
  });

  it("todavía sin ventas, explica que no hay ranking", async () => {
    simularRespuestas({ status: 200, cuerpo: { conPrecios: false, productos: [] } });
    renderConProveedores(<ListaMasVendidos />);

    expect(await screen.findByText("Todavía no tenemos un ranking.")).toBeInTheDocument();
  });

  it("si falla, muestra el error del servidor", async () => {
    simularRespuestas(errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["No pudimos traerlos."] }));
    renderConProveedores(<ListaMasVendidos />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos traerlos.");
  });
});
