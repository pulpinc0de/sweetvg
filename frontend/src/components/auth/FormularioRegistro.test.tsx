import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recargarEn } from "@/lib/navegacion";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { FormularioRegistro } from "./FormularioRegistro";

vi.mock("@/lib/navegacion", () => ({ recargarEn: vi.fn() }));

const perfil = {
  id: "u1",
  nombre: "Ana",
  apellido: "Paz",
  email: "ana@correo.com",
  rol: "Cliente",
  cambioObligatorio: false,
};

async function completar({ contrasena = "Clave2026", confirmacion = "Clave2026" } = {}) {
  await userEvent.type(screen.getByLabelText(/^Nombre/), "Ana");
  await userEvent.type(screen.getByLabelText(/^Apellido/), "Paz");
  await userEvent.type(screen.getByLabelText(/^Teléfono/), "3751123456");
  await userEvent.type(screen.getByLabelText(/^Correo electrónico/), "ana@correo.com");
  await userEvent.type(screen.getByLabelText(/^Contraseña/), contrasena);
  await userEvent.type(screen.getByLabelText(/^Repetí la contraseña/), confirmacion);
  await userEvent.click(screen.getByRole("checkbox"));
}

const confirmar = () => userEvent.click(screen.getByRole("button", { name: "Confirmar registro" }));

beforeEach(() => vi.mocked(recargarEn).mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("FormularioRegistro", () => {
  it("el botón queda deshabilitado hasta aceptar los términos", async () => {
    renderConProveedores(<FormularioRegistro />);
    const boton = screen.getByRole("button", { name: "Confirmar registro" });
    expect(boton).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox"));
    expect(boton).toBeEnabled();
  });

  it("avisa junto al campo si las contraseñas no coinciden, sin llamar al servidor", async () => {
    const fetchSimulado = simularRespuestas();
    renderConProveedores(<FormularioRegistro />);
    await completar({ confirmacion: "Otra2026" });
    await confirmar();
    expect(await screen.findByText("Las contraseñas no coinciden.")).toBeInTheDocument();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("muestra cada error del servidor junto a su campo, incluido el teléfono", async () => {
    simularRespuestas(
      errorDelServidor(409, {
        errores: {
          telefono: ["El número de teléfono ingresado ya pertenece a otro cliente."],
          contrasena: ["La contraseña debe tener al menos 8 caracteres."],
        },
      }),
    );
    renderConProveedores(<FormularioRegistro />);
    await completar();
    await confirmar();

    expect(
      await screen.findByText("El número de teléfono ingresado ya pertenece a otro cliente."),
    ).toBeInTheDocument();
    expect(screen.getByText("La contraseña debe tener al menos 8 caracteres.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Teléfono/)).toHaveAttribute("aria-invalid", "true");
    expect(recargarEn).not.toHaveBeenCalled();
  });

  it("un cliente nuevo queda con la sesión iniciada y va a la tienda", async () => {
    const fetchSimulado = simularRespuestas({
      status: 201,
      cuerpo: {
        verificacionPendiente: false,
        sesion: { expiraEn: "2026-11-09T00:00:00Z", usuario: perfil },
      },
    });
    renderConProveedores(<FormularioRegistro />);
    await completar();
    await confirmar();

    await waitFor(() => expect(recargarEn).toHaveBeenCalledWith("/"));
    const [url, opciones] = fetchSimulado.mock.calls[0];
    expect(url).toBe("/api/auth/tienda/registro");
    expect(JSON.parse(opciones.body)).toMatchObject({
      nombre: "Ana",
      telefono: "3751123456",
      aceptaTerminos: true,
    });
  });

  it("si el correo ya figuraba en el local, pide confirmarlo y permite reenviar el enlace", async () => {
    const fetchSimulado = simularRespuestas(
      {
        status: 201,
        cuerpo: { verificacionPendiente: true, mensaje: "Te enviamos un correo para confirmar tu dirección." },
      },
      { status: 200, cuerpo: { mensaje: "Si hay un registro pendiente con ese correo, te enviamos un enlace nuevo." } },
    );
    renderConProveedores(<FormularioRegistro />);
    await completar();
    await confirmar();

    expect(await screen.findByRole("heading", { name: "Revisá tu correo" })).toBeInTheDocument();
    expect(screen.getByText("ana@correo.com")).toBeInTheDocument();
    expect(recargarEn).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Enviarme un enlace nuevo" }));
    expect(await screen.findByText(/te enviamos un enlace nuevo/)).toBeInTheDocument();
    expect(fetchSimulado.mock.calls[1][0]).toBe("/api/auth/tienda/reenviar-verificacion");
  });
});

it("sin mensaje del servidor usa el texto propio", async () => {
  simularRespuestas({ status: 201, cuerpo: { verificacionPendiente: true } });
  renderConProveedores(<FormularioRegistro />);
  await completar();
  await confirmar();

  expect(
    await screen.findByText("Te enviamos un correo para confirmar tu dirección."),
  ).toBeInTheDocument();
});
