import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { CatalogoTienda } from "./CatalogoTienda";

// Quién tiene la sesión se cambia en cada prueba; el catálogo no depende de cómo se consulta.
const sesion = vi.hoisted(() => ({ data: null as unknown, isPending: false }));
vi.mock("@/hooks/useSesion", () => ({ useSesion: () => sesion }));

const presentacion = (cambios = {}) => ({
  id: "m1",
  nombre: "Porción",
  precio: 3200,
  disponible: true,
  ...cambios,
});

const producto = (cambios = {}) => ({
  id: "p1",
  nombre: "Chocotorta",
  descripcion: "Con dulce de leche",
  imagenes: ["/catalogo/chocotorta.svg"],
  disponible: true,
  presentaciones: [presentacion(), presentacion({ id: "m2", nombre: "Entera", precio: 24000 })],
  ...cambios,
});

const catalogo = (productos: unknown[] = [producto()]) => ({
  status: 200,
  cuerpo: {
    categorias: productos.length
      ? [{ id: "c1", nombre: "Tortas", descripcion: "Tortas enteras o por porción.", productos }]
      : [],
    categoriasDisponibles: [
      { id: "c1", nombre: "Tortas" },
      { id: "c2", nombre: "Tartas" },
    ],
  },
});

beforeEach(() => {
  sesion.data = null;
  sesion.isPending = false;
});
afterEach(() => vi.unstubAllGlobals());

describe("CatalogoTienda", () => {
  it("a un visitante sin sesión no le muestra precios ni disponibilidad", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: {
        conPrecios: false,
        categorias: [
          {
            id: "c1",
            nombre: "Tortas",
            descripcion: null,
            productos: [
              producto({
                disponible: null,
                presentaciones: [presentacion({ precio: null, disponible: null })],
              }),
            ],
          },
        ],
        categoriasDisponibles: [{ id: "c1", nombre: "Tortas" }],
      },
    });
    renderConProveedores(<CatalogoTienda />);

    expect(await screen.findByRole("heading", { name: "Chocotorta" })).toBeInTheDocument();
    expect(screen.queryByText(/3\.200/)).toBeNull();
    expect(screen.queryByText("Sin stock")).toBeNull();
    expect(screen.getByText(/Para ver precios y disponibilidad/)).toBeInTheDocument();
  });

  it("muestra el estado de carga y después los productos con sus precios", async () => {
    simularRespuestas(catalogo());
    renderConProveedores(<CatalogoTienda />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando el catálogo");
    expect(await screen.findByRole("heading", { name: "Chocotorta" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tortas" })).toBeInTheDocument();
    expect(screen.getByText("Con dulce de leche")).toBeInTheDocument();
    expect(screen.getByText(/3\.200/)).toBeInTheDocument();
    expect(screen.getByText(/24\.000/)).toBeInTheDocument();
  });

  it("marca como 'Sin stock' lo que el servidor informa como no disponible", async () => {
    simularRespuestas(
      catalogo([
        producto({
          nombre: "Torta Oreo",
          presentaciones: [
            presentacion(),
            presentacion({ id: "m2", nombre: "Entera", disponible: false }),
          ],
        }),
        producto({
          id: "p2",
          nombre: "Torta Rogel",
          disponible: false,
          presentaciones: [presentacion({ id: "m3", disponible: false })],
        }),
      ]),
    );
    renderConProveedores(<CatalogoTienda />);

    await screen.findByRole("heading", { name: "Torta Oreo" });
    // Una presentación sin stock, más el producto completo sin stock (su etiqueta y la de su presentación).
    expect(screen.getAllByText("Sin stock")).toHaveLength(3);
  });

  it("sin ningún producto activo muestra el mensaje del catálogo vacío", async () => {
    simularRespuestas(catalogo([]));
    renderConProveedores(<CatalogoTienda />);

    expect(
      await screen.findByText("No hay productos disponibles para mostrar en este momento."),
    ).toBeInTheDocument();
  });

  it("si falla, muestra el mensaje del servidor y permite reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, {
        codigo: "ERROR_INTERNO",
        erroresGenerales: ["Ocurrió un problema. Intentá de nuevo en unos minutos."],
      }),
      catalogo(),
    );
    renderConProveedores(<CatalogoTienda />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Ocurrió un problema");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("heading", { name: "Chocotorta" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });

  it("la búsqueda se resuelve en el servidor, esperando a que se deje de escribir", async () => {
    const simulado = simularRespuestas(catalogo(), catalogo());
    renderConProveedores(<CatalogoTienda />);
    await screen.findByRole("heading", { name: "Chocotorta" });

    await userEvent.type(screen.getByLabelText("Buscar un producto"), "choco");

    await waitFor(() => expect(simulado).toHaveBeenCalledTimes(2));
    expect(simulado.mock.calls[0][0]).toBe("/api/catalogo");
    // Una sola consulta con todo lo escrito, no una por cada letra.
    expect(simulado.mock.calls[1][0]).toBe("/api/catalogo?busqueda=choco");
  });

  it("filtra por categoría y marca la categoría elegida", async () => {
    const simulado = simularRespuestas(catalogo(), catalogo());
    renderConProveedores(<CatalogoTienda />);
    await screen.findByRole("heading", { name: "Chocotorta" });

    const tartas = screen.getByRole("button", { name: "Tartas" });
    expect(screen.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(tartas);

    await waitFor(() => expect(simulado).toHaveBeenCalledTimes(2));
    expect(simulado.mock.calls[1][0]).toBe("/api/catalogo?categoriaId=c2");
    expect(tartas).toHaveAttribute("aria-pressed", "true");
  });

  it("si la búsqueda no encuentra nada, lo explica y permite quitar los filtros", async () => {
    const simulado = simularRespuestas(catalogo(), catalogo([]), catalogo());
    renderConProveedores(<CatalogoTienda />);
    await screen.findByRole("heading", { name: "Chocotorta" });

    await userEvent.type(screen.getByLabelText("Buscar un producto"), "pizza");
    expect(await screen.findByText("No encontramos productos")).toBeInTheDocument();
    // Con una búsqueda activa no es el catálogo vacío: los filtros siguen a la vista.
    expect(screen.getByRole("button", { name: "Tartas" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Quitar filtros" }));

    expect(await screen.findByRole("heading", { name: "Chocotorta" })).toBeInTheDocument();
    expect(screen.getByLabelText("Buscar un producto")).toHaveValue("");
    expect(simulado.mock.calls.at(-1)?.[0]).toBe("/api/catalogo");
  });

  describe("compra", () => {
    it("a un visitante no le ofrece comprar: le propone ingresar o crear su cuenta", async () => {
      simularRespuestas(catalogo());
      renderConProveedores(<CatalogoTienda />);
      await screen.findByRole("heading", { name: "Chocotorta" });

      expect(screen.queryByRole("button", { name: /Agregar al carrito/ })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "ingresá" })).toHaveAttribute("href", "/ingresar");
      expect(screen.getByRole("link", { name: "creá tu cuenta" })).toHaveAttribute("href", "/registro");
    });

    it("a un cliente con sesión le muestra agregar al carrito en cada presentación, con la cantidad en cero", async () => {
      sesion.data = { rol: "Cliente", nombre: "Ana" };
      simularRespuestas(catalogo());
      renderConProveedores(<CatalogoTienda />);
      await screen.findByRole("heading", { name: "Chocotorta" });

      expect(
        screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Porción" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Entera" }),
      ).toBeInTheDocument();
      for (const campo of screen.getAllByRole("textbox", { name: /^Cantidad de Chocotorta/ })) {
        expect(campo).toHaveValue("0");
      }
      expect(screen.queryByRole("link", { name: "ingresá" })).not.toBeInTheDocument();
    });

    it("una presentación sin stock no se puede agregar", async () => {
      sesion.data = { rol: "Cliente", nombre: "Ana" };
      simularRespuestas(
        catalogo([
          producto({
            presentaciones: [
              presentacion(),
              presentacion({ id: "m2", nombre: "Entera", disponible: false }),
            ],
          }),
        ]),
      );
      renderConProveedores(<CatalogoTienda />);
      await screen.findByRole("heading", { name: "Chocotorta" });

      expect(
        screen.getByRole("button", { name: "Agregar al carrito: Chocotorta, Entera" }),
      ).toBeDisabled();
      // Sin stock tampoco se puede elegir cantidad; con stock sí.
      expect(screen.getByRole("textbox", { name: "Cantidad de Chocotorta, Entera" })).toBeDisabled();
      expect(screen.getByRole("textbox", { name: "Cantidad de Chocotorta, Porción" })).toBeEnabled();
    });

    it("el personal del panel no ve opciones de compra", async () => {
      sesion.data = { rol: "Administrador", nombre: "Vanesa" };
      simularRespuestas(catalogo());
      renderConProveedores(<CatalogoTienda />);
      await screen.findByRole("heading", { name: "Chocotorta" });

      expect(screen.queryByRole("button", { name: /Agregar al carrito/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "ingresá" })).not.toBeInTheDocument();
    });
  });
});
