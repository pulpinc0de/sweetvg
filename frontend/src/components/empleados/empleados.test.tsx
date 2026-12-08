import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cuerpoEnviado, falla, renderConProveedores, simularApi } from "@/test/utilidades";
import { FichaEmpleado, FichaPorRuta } from "./FichaEmpleado";
import { FormularioEditarEmpleado, FormularioNuevoEmpleado } from "./FormulariosEmpleado";
import { ListadoEmpleados } from "./ListadoEmpleados";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({ id: "e1" }),
  useSearchParams: () => new URLSearchParams(),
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
  ultimoAcceso: null,
  debeCambiarContrasena: false,
  restricciones: { desactivar: null, cambiarRol: null, reactivar: null },
  ...cambios,
});
const boton = (name: string) => screen.getByRole("button", { name });
const motivo = (texto: string) => falla(422, { erroresGenerales: [texto] });

beforeEach(() => push.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("alta de empleado", () => {
  const completar = async () => {
    await userEvent.type(screen.getByLabelText(/^Nombre/), "Ana");
    await userEvent.type(screen.getByLabelText(/^Apellido/), "Gómez");
    await userEvent.type(screen.getByLabelText(/^Correo/), "ana@correo.com");
    await userEvent.type(screen.getByLabelText(/^Contraseña provisoria/), "Provisoria1");
    await userEvent.click(boton("Guardar cuenta"));
  };

  it("exige los datos", async () => {
    const llamadas = simularApi({});
    renderConProveedores(<FormularioNuevoEmpleado />);

    await userEvent.click(boton("Guardar cuenta"));

    expect(await screen.findByText("Ingresá una contraseña provisoria.")).toBeInTheDocument();
    expect(llamadas).not.toHaveBeenCalled();
  });

  it("confirma, crea la cuenta y va a la ficha", async () => {
    const llamadas = simularApi({ "POST empleados": ficha() });
    renderConProveedores(<FormularioNuevoEmpleado />);
    await completar();

    await userEvent.click(await screen.findByRole("button", { name: "Volver" }));
    await userEvent.click(boton("Guardar cuenta"));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, crear cuenta" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/panel/empleados/e1?alta=1"));
    expect(cuerpoEnviado(llamadas, "POST empleados")).toMatchObject({ rol: "Empleado" });
  });

  it("muestra el rechazo del servidor y permite cancelar", async () => {
    simularApi({ "POST empleados": motivo("Ese correo ya está en uso.") });
    renderConProveedores(<FormularioNuevoEmpleado />);
    await completar();

    await userEvent.click(await screen.findByRole("button", { name: "Sí, crear cuenta" }));

    expect(await screen.findByText("Ese correo ya está en uso.")).toBeInTheDocument();
    await userEvent.click(boton("Cancelar"));
    expect(push).toHaveBeenCalledWith("/panel/empleados");
  });
});

describe("edición de empleado", () => {
  it("sin correo previo y con el rol bloqueado no envía el rol", async () => {
    const llamadas = simularApi({ "PATCH empleados/e1": ficha() });
    const alGuardar = vi.fn();
    renderConProveedores(
      <FormularioEditarEmpleado
        ficha={ficha({ email: null, restricciones: { cambiarRol: "No se puede." } }) as never}
        alGuardar={alGuardar}
        alCancelar={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText(/^Correo/), "nuevo@correo.com");
    await userEvent.click(boton("Guardar cambios"));
    await userEvent.click(await screen.findByRole("button", { name: "Volver" }));
    await userEvent.click(boton("Guardar cambios"));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    await waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(cuerpoEnviado(llamadas, "PATCH empleados/e1")).not.toHaveProperty("rol");
  });
});

describe("ficha de empleado", () => {
  const admin = { id: "u1", nombre: "Vane", rol: "Administrador" };

  it("se edita, se cancela y se guarda", async () => {
    simularApi({ "GET auth/yo": admin, "GET empleados/e1": ficha(), "PATCH empleados/e1": ficha() });
    renderConProveedores(<FichaPorRuta />);

    await userEvent.click(await screen.findByRole("button", { name: /Editar/ }));
    await userEvent.click(boton("Cancelar"));
    await userEvent.click(screen.getByRole("button", { name: /Editar/ }));
    await userEvent.click(boton("Guardar cambios"));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByText("Los cambios se guardaron.")).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i ofrece reintentar solo si sirve", async (estado, botones) => {
    const llamadas = simularApi({
      "GET auth/yo": admin,
      "GET empleados/e1": falla(estado, { erroresGenerales: ["No se pudo."] }),
    });
    renderConProveedores(<FichaEmpleado id="e1" />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(botones);
    if (botones) {
      const antes = llamadas.mock.calls.length;
      await userEvent.click(boton("Intentar de nuevo"));
      await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
    }
  });
});

it("el listado tolera un límite vacío y no repite una búsqueda igual", async () => {
  const llamadas = simularApi({
    "GET empleados": { items: [ficha()], total: 1, pagina: 1, limite: 0 },
  });
  renderConProveedores(<ListadoEmpleados />);
  await screen.findByRole("link", { name: "Gómez, Ana" });
  const campo = screen.getByLabelText("Buscar por nombre, apellido o correo");

  await userEvent.type(campo, "a");
  await userEvent.clear(campo);
  await new Promise((listo) => setTimeout(listo, 400));

  expect(llamadas).toHaveBeenCalledTimes(1);
});
