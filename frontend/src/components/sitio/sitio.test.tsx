import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { InvitacionFinal } from "./InvitacionFinal";
import { InvitacionTortas } from "./InvitacionTortas";
import { MasVendidosCarrusel } from "./MasVendidosCarrusel";
import { MuestraDeVidriera } from "./MuestraDeVidriera";
import { PortadaInicio } from "./PortadaInicio";
import { PreguntasFrecuentes } from "./PreguntasFrecuentes";
import { SobreNosotros } from "./SobreNosotros";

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
    expect(screen.getByRole("link", { name: /Ver vidriera/ })).toHaveAttribute("href", "/vidriera");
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

describe("MasVendidosCarrusel", () => {
  it("muestra los productos en el orden que manda el servidor, dentro de un carrusel con flechas", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: { conPrecios: false, productos: [producto("p2", "Alfajores"), producto("p1", "Medialunas")] },
    });
    renderConProveedores(<MasVendidosCarrusel />);

    const lista = await screen.findByRole("list", { name: "Los más vendidos" });
    expect(screen.getByRole("heading", { name: "Los más vendidos", level: 2 })).toBeInTheDocument();
    const titulos = within(lista).getAllByRole("heading");
    expect(titulos.map((titulo) => titulo.textContent)).toEqual(["Alfajores", "Medialunas"]);
    // Es una sección de la portada: la barra de navegación llega con #mas-vendidos.
    expect(document.getElementById("mas-vendidos")).not.toBeNull();
  });

  it("las flechas corren el carrusel y la de atrás empieza deshabilitada", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: { conPrecios: false, productos: [producto("p2", "Alfajores"), producto("p1", "Medialunas")] },
    });
    renderConProveedores(<MasVendidosCarrusel />);
    await screen.findByRole("list", { name: "Los más vendidos" });
    const lista = screen.getByRole("list", { name: "Los más vendidos" });
    const mover = vi.fn();
    lista.scrollBy = mover as unknown as typeof lista.scrollBy;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    // En jsdom no hay medidas: el carrusel tiene más tarjetas de las que entran.
    Object.defineProperty(lista, "scrollWidth", { value: 1000 });
    Object.defineProperty(lista, "clientWidth", { value: 300 });
    fireEvent.scroll(lista);

    expect(screen.getByRole("button", { name: "Ver los anteriores" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Ver los siguientes" }));

    expect(mover).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
  });

  it("sin productos para mostrar, lo explica", async () => {
    simularRespuestas({ status: 200, cuerpo: { conPrecios: false, productos: [] } });
    renderConProveedores(<MasVendidosCarrusel />);

    expect(await screen.findByText("Todavía no hay tortas ni tartas para mostrar.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Los más vendidos" })).toBeInTheDocument();
  });

  it("si falla, muestra el error del servidor", async () => {
    simularRespuestas(errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["No pudimos traerlos."] }));
    renderConProveedores(<MasVendidosCarrusel />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos traerlos.");
  });
});

describe("SobreNosotros", () => {
  it("es la sección del final de la portada, con la historia y una foto", () => {
    render(<SobreNosotros />);

    expect(screen.getByRole("heading", { name: "SweetVG, hecho con amor", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /pasteleros/ })).toBeInTheDocument();
    expect(document.getElementById("nosotros")).not.toBeNull();
  });
});

describe("PreguntasFrecuentes", () => {
  it("es la última sección de la portada y cada pregunta se abre para ver su respuesta", async () => {
    render(<PreguntasFrecuentes />);

    expect(screen.getByRole("heading", { name: "Preguntas frecuentes", level: 2 })).toBeInTheDocument();
    expect(document.getElementById("preguntas-frecuentes")).not.toBeNull();

    const pregunta = screen.getByText("¿Hacen envíos a domicilio?");
    expect(pregunta.closest("details")).not.toHaveAttribute("open");
    await userEvent.click(pregunta);
    expect(pregunta.closest("details")).toHaveAttribute("open");
  });
});
