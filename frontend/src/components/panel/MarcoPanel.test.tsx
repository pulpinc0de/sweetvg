import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { MarcoPanel } from "./MarcoPanel";

const reemplazar = vi.fn();
let ruta = "/panel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: reemplazar }),
  usePathname: () => ruta,
}));

const perfil = (cambios = {}) => ({
  id: "u1",
  nombre: "Vanesa",
  apellido: "Gamón",
  email: "vanesa@correo.com",
  rol: "Administrador",
  cambioObligatorio: false,
  ...cambios,
});

const sinSesion = errorDelServidor(401, {
  codigo: "SESION_REQUERIDA",
  erroresGenerales: ["Tu sesión terminó o no es válida. Iniciá sesión de nuevo."],
});

function dibujar() {
  return renderConProveedores(
    <MarcoPanel>
      <p>Contenido interno</p>
    </MarcoPanel>,
  );
}

beforeEach(() => {
  reemplazar.mockReset();
  ruta = "/panel";
});
afterEach(() => vi.unstubAllGlobals());

describe("MarcoPanel", () => {
  it("mientras consulta la sesión muestra el estado de carga y no el contenido", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));
    dibujar();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando el panel");
    expect(screen.queryByText("Contenido interno")).toBeNull();
  });

  it("sin sesión manda al ingreso del panel y no muestra el contenido", async () => {
    simularRespuestas(sinSesion);
    dibujar();
    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/panel/ingresar"));
    expect(screen.queryByText("Contenido interno")).toBeNull();
  });

  it("un cliente no entra al panel interno", async () => {
    simularRespuestas({ status: 200, cuerpo: perfil({ rol: "Cliente" }) });
    dibujar();
    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/panel/ingresar"));
    expect(screen.queryByText("Contenido interno")).toBeNull();
  });

  it("con contraseña provisoria manda a cambiarla", async () => {
    simularRespuestas({ status: 200, cuerpo: perfil({ cambioObligatorio: true }) });
    dibujar();
    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/panel/cambiar-contrasena"));
    expect(screen.queryByText("Contenido interno")).toBeNull();
  });

  it("en la pantalla de cambio de contraseña deja trabajar, sin menú, a quien tiene la provisoria", async () => {
    ruta = "/panel/cambiar-contrasena";
    simularRespuestas({ status: 200, cuerpo: perfil({ cambioObligatorio: true }) });
    dibujar();
    expect(await screen.findByText("Contenido interno")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Secciones del panel" })).toBeNull();
    expect(reemplazar).not.toHaveBeenCalled();
  });

  it("el Administrador ve la sección de usuarios", async () => {
    simularRespuestas({ status: 200, cuerpo: perfil() });
    dibujar();
    expect(await screen.findByText("Contenido interno")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Usuarios" })).toHaveAttribute("href", "/panel/empleados");
    expect(screen.getByRole("link", { name: "Parámetros" })).toHaveAttribute("href", "/panel/parametros");
    expect(screen.getByRole("link", { name: "Solicitudes" })).toHaveAttribute("href", "/panel/solicitudes");
    // Mi perfil está arriba, en el encabezado, con el nombre y el rol.
    expect(screen.getByRole("link", { name: /Mi perfil: Vanesa Gamón, Administrador/ })).toHaveAttribute(
      "href",
      "/panel/mi-perfil",
    );
  });

  it("un empleado no ve la sección de usuarios", async () => {
    simularRespuestas({ status: 200, cuerpo: perfil({ rol: "Empleado" }) });
    dibujar();
    expect(await screen.findByText("Contenido interno")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Usuarios" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Parámetros" })).toBeNull();
    expect(screen.getByRole("link", { name: "Solicitudes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pedidos" })).toHaveAttribute("href", "/panel/pedidos");
  });

  it("si falla la consulta ofrece reintentar", async () => {
    simularRespuestas(errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["Ocurrió un problema de nuestro lado."] }));
    dibujar();
    expect(await screen.findByRole("alert")).toHaveTextContent("Ocurrió un problema de nuestro lado.");
    expect(screen.getByRole("button", { name: "Intentar de nuevo" })).toBeInTheDocument();
  });

  it("cerrar sesión pide confirmación, llama al servidor y vuelve al inicio de la tienda", async () => {
    const fetchSimulado = simularRespuestas(
      { status: 200, cuerpo: perfil() },
      { status: 204 },
    );
    dibujar();
    await userEvent.click(await screen.findByRole("button", { name: "Cerrar sesión" }));
    const dialogo = await screen.findByRole("dialog");
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    await userEvent.click(within(dialogo).getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/"));
    expect(fetchSimulado.mock.calls[1][0]).toBe("/api/auth/cerrar-sesion");
    expect(fetchSimulado.mock.calls[1][1]).toMatchObject({
      method: "POST",
      headers: { "content-type": "application/json" },
    });
  });
});
