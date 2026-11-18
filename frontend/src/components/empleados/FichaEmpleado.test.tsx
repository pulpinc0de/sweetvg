import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { FichaEmpleado } from "./FichaEmpleado";

let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "e1" }),
  useSearchParams: () => parametros,
}));

const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "e1",
  nombre: "Ana",
  apellido: "Gómez",
  email: "ana@correo.com",
  rol: "Empleado",
  estado: "Activo",
  fechaAlta: "2026-01-31",
  fechaBaja: null,
  ultimoAcceso: "2026-02-01T02:15:00.000Z",
  debeCambiarContrasena: false,
  restricciones: { desactivar: null, cambiarRol: null, reactivar: "La cuenta ya está activa." },
  ...cambios,
});

const MENSAJE_UNICO =
  "No es posible desactivar la única cuenta con rol Administrador. Asigne ese rol a otro usuario antes de continuar.";

beforeEach(() => {
  parametros = new URLSearchParams();
});
afterEach(() => vi.unstubAllGlobals());

describe("FichaEmpleado", () => {
  it("muestra los datos con fechas en formato local", async () => {
    simularRespuestas({ status: 200, cuerpo: ficha() });
    renderConProveedores(<FichaEmpleado id="e1" />);

    expect(await screen.findByRole("heading", { name: "Ana Gómez" })).toBeInTheDocument();
    expect(screen.getByText("ana@correo.com")).toBeInTheDocument();
    expect(screen.getByText("31/01/2026")).toBeInTheDocument();
    expect(screen.getByText("31/01/2026 23:15")).toBeInTheDocument();
  });

  it("un empleado que no existe muestra un mensaje y no una pantalla rota", async () => {
    simularRespuestas(errorDelServidor(404, { codigo: "NO_ENCONTRADO", erroresGenerales: ["No encontramos al empleado."] }));
    renderConProveedores(<FichaEmpleado id="e1" />);
    expect(await screen.findByText("No encontramos a este usuario")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Volver al listado/ })).toBeInTheDocument();
  });

  it("avisa que la cuenta se creó cuando se llega desde el alta", async () => {
    parametros = new URLSearchParams({ alta: "1" });
    simularRespuestas({ status: 200, cuerpo: ficha({ debeCambiarContrasena: true }) });
    renderConProveedores(<FichaEmpleado id="e1" />);
    expect(await screen.findByText(/La cuenta se creó/)).toBeInTheDocument();
    expect(screen.getByText("Todavía no cambió su contraseña provisoria.")).toBeInTheDocument();
  });

  it("el único Administrador no se puede desactivar: el botón está bloqueado y se explica por qué", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: ficha({ rol: "Administrador", restricciones: { desactivar: MENSAJE_UNICO, cambiarRol: "x", reactivar: "x" } }),
    });
    renderConProveedores(<FichaEmpleado id="e1" />);
    expect(await screen.findByRole("button", { name: "Desactivar cuenta" })).toBeDisabled();
    expect(screen.getByText(MENSAJE_UNICO)).toBeInTheDocument();
  });

  describe("desactivar", () => {
    it("pide confirmación y no hace nada si se cancela", async () => {
      const fetchSimulado = simularRespuestas({ status: 200, cuerpo: ficha() });
      renderConProveedores(<FichaEmpleado id="e1" />);

      await userEvent.click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
      const dialogo = await screen.findByRole("dialog");
      expect(within(dialogo).getByText(/revocado de forma inmediata/)).toBeInTheDocument();

      await userEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(fetchSimulado).toHaveBeenCalledTimes(1);
    });

    it("al confirmar envía la confirmación al servidor y muestra el resultado", async () => {
      const fetchSimulado = simularRespuestas(
        { status: 200, cuerpo: ficha() },
        { status: 200, cuerpo: ficha({ estado: "Inactivo", fechaBaja: "2026-02-02", restricciones: { desactivar: "La cuenta ya está desactivada.", cambiarRol: null, reactivar: null } }) },
      );
      renderConProveedores(<FichaEmpleado id="e1" />);

      await userEvent.click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
      await userEvent.click(
        within(await screen.findByRole("dialog")).getByRole("button", { name: "Confirmar desactivación" }),
      );

      expect(await screen.findByText(/La cuenta se desactivó/)).toBeInTheDocument();
      const [url, opciones] = fetchSimulado.mock.calls[1];
      expect(url).toBe("/api/empleados/e1/desactivar");
      expect(JSON.parse(opciones.body)).toEqual({ confirmar: true });
      expect(screen.getByText("Desactivado")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Reactivar cuenta" })).toBeEnabled();
    });

    it("si el servidor la rechaza, el motivo aparece dentro del diálogo", async () => {
      simularRespuestas(
        { status: 200, cuerpo: ficha() },
        errorDelServidor(409, { codigo: "REGLA_DE_NEGOCIO", erroresGenerales: [MENSAJE_UNICO] }),
      );
      renderConProveedores(<FichaEmpleado id="e1" />);

      await userEvent.click(await screen.findByRole("button", { name: "Desactivar cuenta" }));
      const dialogo = await screen.findByRole("dialog");
      await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar desactivación" }));

      expect(await within(dialogo).findByRole("alert")).toHaveTextContent(MENSAJE_UNICO);
    });
  });

  it("restablecer la contraseña pide confirmación y envía el pedido", async () => {
    const fetchSimulado = simularRespuestas(
      { status: 200, cuerpo: ficha() },
      { status: 200, cuerpo: ficha({ debeCambiarContrasena: true }) },
    );
    renderConProveedores(<FichaEmpleado id="e1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Restablecer contraseña" }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("ana@correo.com")).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole("button", { name: "Restablecer y enviar" }));

    expect(await screen.findByText(/Le enviamos una contraseña provisoria a ana@correo.com/)).toBeInTheDocument();
    const [url, opciones] = fetchSimulado.mock.calls[1];
    expect(url).toBe("/api/empleados/e1");
    expect(opciones.method).toBe("PATCH");
    expect(JSON.parse(opciones.body)).toEqual({ restablecerContrasena: true });
  });

  it("una cuenta desactivada ofrece reactivar y no restablecer ni desactivar", async () => {
    const fetchSimulado = simularRespuestas(
      { status: 200, cuerpo: ficha({ estado: "Inactivo", fechaBaja: "2026-02-02", restricciones: { desactivar: "La cuenta ya está desactivada.", cambiarRol: null, reactivar: null } }) },
      { status: 200, cuerpo: ficha({ debeCambiarContrasena: true }) },
    );
    renderConProveedores(<FichaEmpleado id="e1" />);

    expect(await screen.findByText("02/02/2026")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restablecer contraseña" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Desactivar cuenta" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Reactivar cuenta" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Reactivar cuenta" }),
    );

    expect(await screen.findByText(/La cuenta se reactivó/)).toBeInTheDocument();
    expect(fetchSimulado.mock.calls[1][0]).toBe("/api/empleados/e1/reactivar");
  });

  it("editar muestra los datos actuales y el error del servidor junto al campo", async () => {
    simularRespuestas(
      { status: 200, cuerpo: ficha() },
      errorDelServidor(409, { errores: { email: ["El correo electrónico ya pertenece a otro usuario del sistema."] } }),
    );
    renderConProveedores(<FichaEmpleado id="e1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Editar datos" }));
    const correo = screen.getByLabelText(/^Correo electrónico/);
    expect(correo).toHaveValue("ana@correo.com");
    await userEvent.clear(correo);
    await userEvent.type(correo, "otra@correo.com");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(
      await screen.findByText("El correo electrónico ya pertenece a otro usuario del sistema."),
    ).toBeInTheDocument();
    expect(correo).toHaveAttribute("aria-invalid", "true");
  });

  it("al editar el único Administrador el rol queda bloqueado con la explicación del servidor", async () => {
    simularRespuestas({
      status: 200,
      cuerpo: ficha({
        rol: "Administrador",
        restricciones: { desactivar: MENSAJE_UNICO, cambiarRol: "No es posible cambiar el rol de la única cuenta Administrador.", reactivar: "x" },
      }),
    });
    renderConProveedores(<FichaEmpleado id="e1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Editar datos" }));
    expect(screen.getByLabelText(/^Rol/)).toBeDisabled();
    expect(screen.getByText("No es posible cambiar el rol de la única cuenta Administrador.")).toBeInTheDocument();
  });
});
