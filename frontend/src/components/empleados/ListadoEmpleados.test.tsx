import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { ListadoEmpleados } from "./ListadoEmpleados";

const empleado = (cambios = {}) => ({
  id: "e1",
  nombre: "Ana",
  apellido: "Gómez",
  email: "ana@correo.com",
  rol: "Empleado",
  estado: "Activo",
  ...cambios,
});

const pagina = (items: unknown[], total = items.length) => ({
  status: 200,
  cuerpo: { items, total, pagina: 1, limite: 15 },
});

afterEach(() => vi.unstubAllGlobals());

describe("ListadoEmpleados", () => {
  it("muestra el estado de carga y después las cuentas, con enlace a cada ficha", async () => {
    simularRespuestas(
      pagina([empleado(), empleado({ id: "e2", nombre: "Beto", apellido: "Ríos", email: "beto@correo.com", estado: "Inactivo" })]),
    );
    renderConProveedores(<ListadoEmpleados />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando usuarios");
    const enlace = await screen.findByRole("link", { name: "Gómez, Ana" });
    expect(enlace).toHaveAttribute("href", "/panel/empleados/e1");
    expect(screen.getByText("ana@correo.com")).toBeInTheDocument();
    expect(screen.getByText("Activo")).toBeInTheDocument();
    expect(screen.getByText("Desactivado")).toBeInTheDocument();
  });

  it("sin cuentas ni filtros invita a cargar la primera", async () => {
    simularRespuestas(pagina([]));
    renderConProveedores(<ListadoEmpleados />);
    expect(await screen.findByText("Todavía no hay usuarios")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Nuevo empleado" }).length).toBeGreaterThan(0);
  });

  it("al buscar pide al servidor lo escrito y, si no hay coincidencias, lo explica", async () => {
    const fetchSimulado = simularRespuestas(pagina([empleado()]), pagina([]));
    renderConProveedores(<ListadoEmpleados />);
    await screen.findByRole("link", { name: "Gómez, Ana" });

    await userEvent.type(screen.getByLabelText("Buscar por nombre, apellido o correo"), "zzz");

    expect(await screen.findByText("No se encontraron usuarios")).toBeInTheDocument();
    const ultimaUrl = String(fetchSimulado.mock.calls.at(-1)?.[0]);
    expect(ultimaUrl).toContain("busqueda=zzz");
    expect(ultimaUrl).toContain("pagina=1");
  });

  it("el filtro por estado se envía al servidor", async () => {
    const fetchSimulado = simularRespuestas(pagina([empleado()]), pagina([]));
    renderConProveedores(<ListadoEmpleados />);
    await screen.findByRole("link", { name: "Gómez, Ana" });

    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Inactivo");

    await waitFor(() => expect(String(fetchSimulado.mock.calls.at(-1)?.[0])).toContain("estado=Inactivo"));
  });

  it("pagina con los totales que informa el servidor", async () => {
    const fetchSimulado = simularRespuestas(pagina([empleado()], 31), pagina([empleado()], 31));
    renderConProveedores(<ListadoEmpleados />);
    expect(await screen.findByText("Mostrando 1–15 de 31")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() => expect(String(fetchSimulado.mock.calls.at(-1)?.[0])).toContain("pagina=2"));
  });

  it("si falla la consulta lo explica y permite reintentar", async () => {
    const fetchSimulado = simularRespuestas(
      errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["Ocurrió un problema de nuestro lado."] }),
      pagina([empleado()]),
    );
    renderConProveedores(<ListadoEmpleados />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Ocurrió un problema de nuestro lado.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("link", { name: "Gómez, Ana" })).toBeInTheDocument();
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });

  it("si no tiene permiso muestra el motivo y no ofrece reintentar", async () => {
    simularRespuestas(
      errorDelServidor(403, { codigo: "SIN_PERMISO", erroresGenerales: ["No tenés permiso para realizar esta acción."] }),
    );
    renderConProveedores(<ListadoEmpleados />);
    expect(await screen.findByRole("alert")).toHaveTextContent("No tenés permiso para realizar esta acción.");
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).toBeNull();
  });
});
