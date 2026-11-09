import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { FormularioRestablecer } from "./FormularioRestablecer";

let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => parametros,
}));

const ENLACE_VENCIDO =
  "El enlace venció o ya fue utilizado. Podés pedir uno nuevo.";

async function completar(nueva = "Nueva2026", confirmacion = "Nueva2026") {
  await userEvent.type(await screen.findByLabelText(/^Contraseña nueva/), nueva);
  await userEvent.type(screen.getByLabelText(/^Repetí la contraseña nueva/), confirmacion);
  await userEvent.click(screen.getByRole("button", { name: "Guardar contraseña" }));
}

beforeEach(() => {
  parametros = new URLSearchParams({ token: "token-del-correo" });
});
afterEach(() => vi.unstubAllGlobals());

describe("FormularioRestablecer", () => {
  it("con un enlace válido (el servidor responde sin contenido) muestra el formulario, no un error", async () => {
    const fetchSimulado = simularRespuestas({ status: 204 });
    renderConProveedores(<FormularioRestablecer />);

    expect(await screen.findByLabelText(/^Contraseña nueva/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    const [url, opciones] = fetchSimulado.mock.calls[0];
    expect(url).toBe("/api/auth/recuperar/validar-enlace");
    expect(JSON.parse(opciones.body)).toEqual({ token: "token-del-correo" });
  });

  it("mientras verifica el enlace muestra el estado de carga", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));
    renderConProveedores(<FormularioRestablecer />);
    expect(screen.getByRole("status")).toHaveTextContent("Verificando el enlace");
  });

  it("con un enlace vencido o ya usado lo explica y ofrece pedir uno nuevo", async () => {
    simularRespuestas(errorDelServidor(410, { codigo: "REGLA_DE_NEGOCIO", erroresGenerales: [ENLACE_VENCIDO] }));
    renderConProveedores(<FormularioRestablecer />);

    expect(await screen.findByRole("alert")).toHaveTextContent(ENLACE_VENCIDO);
    expect(screen.getByRole("link", { name: "Pedir un enlace nuevo" })).toHaveAttribute(
      "href",
      "/recuperar-contrasena",
    );
    expect(screen.queryByLabelText(/^Contraseña nueva/)).toBeNull();
  });

  it("sin el código en la dirección avisa que el enlace está incompleto y no consulta al servidor", () => {
    parametros = new URLSearchParams();
    const fetchSimulado = simularRespuestas();
    renderConProveedores(<FormularioRestablecer />);
    expect(screen.getByText(/El enlace está incompleto/)).toBeInTheDocument();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("al guardar envía el código y las contraseñas, y ofrece ir a ingresar a la tienda", async () => {
    const fetchSimulado = simularRespuestas(
      { status: 204 },
      { status: 200, cuerpo: { mensaje: "Tu contraseña se actualizó. Ya podés iniciar sesión.", origen: "tienda" } },
    );
    renderConProveedores(<FormularioRestablecer />);
    await completar();

    expect(await screen.findByRole("heading", { name: "¡Listo!" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a iniciar sesión" })).toHaveAttribute("href", "/ingresar");
    const [url, opciones] = fetchSimulado.mock.calls[1];
    expect(url).toBe("/api/auth/restablecer");
    expect(JSON.parse(opciones.body)).toEqual({
      token: "token-del-correo",
      nuevaContrasena: "Nueva2026",
      confirmacionContrasena: "Nueva2026",
    });
  });

  it("al personal lo lleva al ingreso del panel", async () => {
    simularRespuestas(
      { status: 204 },
      { status: 200, cuerpo: { mensaje: "Tu contraseña se actualizó. Ya podés iniciar sesión.", origen: "panel" } },
    );
    renderConProveedores(<FormularioRestablecer />);
    await completar();
    expect(await screen.findByRole("link", { name: "Ir a iniciar sesión" })).toHaveAttribute(
      "href",
      "/panel/ingresar",
    );
  });

  it("muestra junto al campo el error del servidor, por ejemplo una contraseña débil", async () => {
    simularRespuestas(
      { status: 204 },
      errorDelServidor(400, { errores: { nuevaContrasena: ["La contraseña debe tener al menos 8 caracteres, con al menos una letra y un número."] } }),
    );
    renderConProveedores(<FormularioRestablecer />);
    await completar("corta1", "corta1");

    expect(await screen.findByText(/debe tener al menos 8 caracteres/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Contraseña nueva/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("heading", { name: "¡Listo!" })).toBeNull();
  });

  it("si las contraseñas no coinciden avisa junto al campo, sin llamar al servidor", async () => {
    const fetchSimulado = simularRespuestas({ status: 204 });
    renderConProveedores(<FormularioRestablecer />);
    await completar("Nueva2026", "Otra2026");

    expect(await screen.findByText("Las contraseñas no coinciden.")).toBeInTheDocument();
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
  });
});
