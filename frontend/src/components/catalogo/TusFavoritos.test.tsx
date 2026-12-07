import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { TusFavoritos } from "./TusFavoritos";

const sesion = vi.hoisted(() => ({ data: null as unknown, isPending: false }));
vi.mock("@/hooks/useSesion", () => ({ useSesion: () => sesion }));

const favorito = {
  id: "p1",
  nombre: "Torta Oreo",
  descripcion: null,
  imagenes: [],
  disponible: true,
  presentaciones: [{ id: "m1", nombre: "Porción", precio: 3200, disponible: true }],
};

beforeEach(() => {
  sesion.data = { id: "u1", rol: "Cliente", nombre: "Ana" };
  sesion.isPending = false;
});
afterEach(() => vi.unstubAllGlobals());

describe("TusFavoritos", () => {
  it("a un cliente con compras le avisa que hay de lo que le gusta", async () => {
    simularRespuestas({ status: 200, cuerpo: { conPrecios: true, productos: [favorito] } });
    renderConProveedores(<TusFavoritos />);

    expect(await screen.findByRole("heading", { name: "Tus favoritos" })).toBeInTheDocument();
    expect(screen.getByText("Torta Oreo")).toBeInTheDocument();
  });

  it("no muestra nada si todavía no compró", async () => {
    const llamadas = simularRespuestas({ status: 200, cuerpo: { conPrecios: true, productos: [] } });
    renderConProveedores(<TusFavoritos />);

    await vi.waitFor(() => expect(llamadas).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "Tus favoritos" })).not.toBeInTheDocument();
  });

  it("no muestra nada si no se pudo traer: la vidriera sigue igual", async () => {
    const llamadas = simularRespuestas({ status: 500, cuerpo: { erroresGenerales: ["Falló."] } });
    renderConProveedores(<TusFavoritos />);

    await vi.waitFor(() => expect(llamadas).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "Tus favoritos" })).not.toBeInTheDocument();
  });

  it("a un visitante ni siquiera se lo consulta", () => {
    sesion.data = null;
    const llamadas = simularRespuestas();
    renderConProveedores(<TusFavoritos />);

    expect(llamadas).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { name: "Tus favoritos" })).not.toBeInTheDocument();
  });
});
