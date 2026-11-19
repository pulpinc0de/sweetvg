import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { FormularioIngreso } from "./FormularioIngreso";

const reemplazar = vi.fn();
const refrescar = vi.fn();
let parametros = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: reemplazar, refresh: refrescar }),
  useSearchParams: () => parametros,
}));

const perfil = (cambios = {}) => ({
  id: "u1",
  nombre: "Ana",
  apellido: "Paz",
  email: "ana@correo.com",
  rol: "Cliente",
  cambioObligatorio: false,
  ...cambios,
});

async function completarYEnviar(correo = "ana@correo.com", contrasena = "Clave2026") {
  await userEvent.type(screen.getByLabelText(/Correo electrónico/), correo);
  await userEvent.type(screen.getByLabelText(/^Contraseña/), contrasena);
  await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));
}

beforeEach(() => {
  reemplazar.mockReset();
  parametros = new URLSearchParams();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FormularioIngreso", () => {
  it("con los campos vacíos avisa junto a cada uno y no llama al servidor", async () => {
    const fetchSimulado = simularRespuestas();
    renderConProveedores(<FormularioIngreso superficie="tienda" />);

    await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByText("Ingresá tu correo electrónico.")).toBeInTheDocument();
    expect(screen.getByText("Ingresá tu contraseña.")).toBeInTheDocument();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("un correo con formato inválido se marca antes de enviar", async () => {
    const fetchSimulado = simularRespuestas();
    renderConProveedores(<FormularioIngreso superficie="tienda" />);
    await completarYEnviar("sin-arroba", "Clave2026");
    expect(await screen.findByText("Ingresá un correo electrónico válido.")).toBeInTheDocument();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("muestra junto al campo el error que devuelve el servidor", async () => {
    simularRespuestas(
      errorDelServidor(400, { errores: { email: ["El servidor no acepta este correo."] } }),
    );
    renderConProveedores(<FormularioIngreso superficie="tienda" />);

    await completarYEnviar();

    expect(await screen.findByText("El servidor no acepta este correo.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo electrónico/)).toHaveAttribute("aria-invalid", "true");
    expect(reemplazar).not.toHaveBeenCalled();
  });

  it("muestra el mensaje general cuando las credenciales son incorrectas", async () => {
    simularRespuestas(
      errorDelServidor(401, {
        codigo: "REGLA_DE_NEGOCIO",
        erroresGenerales: ["Correo o contraseña incorrectos."],
      }),
    );
    renderConProveedores(<FormularioIngreso superficie="tienda" />);

    await completarYEnviar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Correo o contraseña incorrectos.");
  });

  it("al ingresar a la tienda vuelve a la página de donde venía", async () => {
    parametros = new URLSearchParams({ siguiente: "/cuenta/cambiar-contrasena" });
    const fetchSimulado = simularRespuestas({
      status: 200,
      cuerpo: { expiraEn: "2026-11-09T00:00:00Z", usuario: perfil() },
    });
    renderConProveedores(<FormularioIngreso superficie="tienda" />);

    await completarYEnviar();

    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/cuenta/cambiar-contrasena"));
    // Descarta las pantallas precargadas sin sesión (si no, un enlace seguiría llevando al ingreso).
    expect(refrescar).toHaveBeenCalled();
    const [url, opciones] = fetchSimulado.mock.calls[0];
    expect(url).toBe("/api/auth/tienda/login");
    expect(JSON.parse(opciones.body)).toEqual({ email: "ana@correo.com", contrasena: "Clave2026" });
  });

  it("ignora un destino que apunta a otro sitio", async () => {
    parametros = new URLSearchParams({ siguiente: "https://sitio-malicioso.com" });
    simularRespuestas({
      status: 200,
      cuerpo: { expiraEn: "2026-11-09T00:00:00Z", usuario: perfil() },
    });
    renderConProveedores(<FormularioIngreso superficie="tienda" />);

    await completarYEnviar();

    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/"));
  });

  it("el personal con contraseña provisoria va directo a cambiarla", async () => {
    const fetchSimulado = simularRespuestas({
      status: 200,
      cuerpo: {
        expiraEn: "2026-11-09T00:00:00Z",
        usuario: perfil({ rol: "Empleado", cambioObligatorio: true }),
      },
    });
    renderConProveedores(<FormularioIngreso superficie="panel" />);

    await completarYEnviar();

    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/panel/cambiar-contrasena"));
    expect(fetchSimulado.mock.calls[0][0]).toBe("/api/auth/panel/login");
  });

  it("el personal sin cambio pendiente va al inicio del panel", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: { expiraEn: "2026-11-09T00:00:00Z", usuario: perfil({ rol: "Administrador" }) },
    });
    renderConProveedores(<FormularioIngreso superficie="panel" />);
    await completarYEnviar();
    await waitFor(() => expect(reemplazar).toHaveBeenCalledWith("/panel"));
  });

  it("el panel no ofrece crear una cuenta; la tienda sí", () => {
    const { unmount } = renderConProveedores(<FormularioIngreso superficie="panel" />);
    expect(screen.queryByRole("link", { name: "Crear cuenta" })).toBeNull();
    unmount();
    renderConProveedores(<FormularioIngreso superficie="tienda" />);
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toBeInTheDocument();
  });

  it("mientras se envía deshabilita el botón para evitar envíos repetidos", async () => {
    let terminar: (respuesta: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(new Promise<Response>((resolver) => (terminar = resolver))),
    );
    renderConProveedores(<FormularioIngreso superficie="tienda" />);

    await completarYEnviar();

    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeDisabled();
    terminar(new Response(JSON.stringify({ expiraEn: "x", usuario: perfil() }), { status: 200 }));
  });
});
