import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { ParametrosDelSistema } from "./ParametrosDelSistema";

const parametro = (cambios = {}) => ({
  clave: "horasTrabajoPorDia",
  grupo: "Precios y producción",
  etiqueta: "Horas de trabajo por día",
  descripcion: "Horas que rinde un día de producción.",
  unidad: "horas",
  entero: true,
  minimo: 1,
  maximo: 24,
  valor: 8,
  nota: null,
  ...cambios,
});

const parametros = () => [
  parametro({
    clave: "plazoCancelacionTortaHoras",
    grupo: "Pedidos y plazos",
    etiqueta: "Plazo de cancelación, solo torta",
    unidad: "horas",
    minimo: 1,
    maximo: 168,
    valor: 48,
  }),
  parametro(),
  parametro({
    clave: "porcentajeDescuentoMaximoEmpleado",
    grupo: "Descuentos",
    etiqueta: "Descuento máximo del Empleado",
    unidad: "%",
    entero: false,
    minimo: 0,
    maximo: 100,
    valor: 0,
  }),
];

const respuesta = (cuerpo: unknown) => ({ status: 200, cuerpo });

afterEach(() => vi.unstubAllGlobals());

describe("ParametrosDelSistema", () => {
  it("muestra la carga y después los parámetros agrupados, con su explicación y su rango", async () => {
    simularRespuestas(respuesta(parametros()));
    renderConProveedores(<ParametrosDelSistema />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando los parámetros");
    expect(await screen.findByRole("heading", { name: "Parámetros del sistema" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Pedidos y plazos" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Precios y producción" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Descuentos" })).toBeInTheDocument();
    expect(screen.getByLabelText("Horas de trabajo por día (horas)")).toHaveValue("8");
    expect(screen.getByText(/Horas que rinde un día de producción\. Entre 1 y 24\./)).toBeInTheDocument();
    expect(screen.getByLabelText("Descuento máximo del Empleado (%)")).toHaveValue("0");
  });

  it("muestra junto a la anticipación el rango de días que calcula el servidor", async () => {
    simularRespuestas(
      respuesta([
        parametro({
          clave: "anticipacionMinimaTortaDias",
          grupo: "Pedidos y plazos",
          etiqueta: "Anticipación mínima: solo torta",
          unidad: "días",
          minimo: 0,
          maximo: 365,
          valor: 4,
          nota: "Se puede pedir con entre 4 y 30 días de anticipación: un rango de 26 días.",
        }),
      ]),
    );
    renderConProveedores(<ParametrosDelSistema />);

    expect(
      await screen.findByText("Se puede pedir con entre 4 y 30 días de anticipación: un rango de 26 días."),
    ).toBeInTheDocument();
  });

  it("guarda solo lo que cambió y muestra los valores que devolvió el servidor", async () => {
    const guardados = parametros().map((p) => (p.clave === "horasTrabajoPorDia" ? { ...p, valor: 6 } : p));
    const simulado = simularRespuestas(respuesta(parametros()), respuesta(guardados));
    renderConProveedores(<ParametrosDelSistema />);
    const campo = await screen.findByLabelText("Horas de trabajo por día (horas)");

    await userEvent.clear(campo);
    await userEvent.type(campo, "6");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByText("Guardamos los parámetros.")).toBeInTheDocument();
    expect(simulado.mock.calls[1][0]).toBe("/api/configuracion");
    expect(simulado.mock.calls[1][1].method).toBe("PATCH");
    expect(JSON.parse(simulado.mock.calls[1][1].body)).toEqual({ horasTrabajoPorDia: 6 });
    expect(screen.getByLabelText("Horas de trabajo por día (horas)")).toHaveValue("6");
  });

  it("acepta la coma como separador decimal", async () => {
    const simulado = simularRespuestas(
      respuesta(parametros()),
      respuesta(
        parametros().map((p) =>
          p.clave === "porcentajeDescuentoMaximoEmpleado" ? { ...p, valor: 12.5 } : p,
        ),
      ),
    );
    renderConProveedores(<ParametrosDelSistema />);
    const campo = await screen.findByLabelText("Descuento máximo del Empleado (%)");

    await userEvent.clear(campo);
    await userEvent.type(campo, "12,5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByText("Guardamos los parámetros.")).toBeInTheDocument();
    expect(JSON.parse(simulado.mock.calls[1][1].body)).toEqual({
      porcentajeDescuentoMaximoEmpleado: 12.5,
    });
    expect(screen.getByLabelText("Descuento máximo del Empleado (%)")).toHaveValue("12,5");
  });

  it("si no se cambió nada, lo avisa y no le pide nada al servidor", async () => {
    const simulado = simularRespuestas(respuesta(parametros()));
    renderConProveedores(<ParametrosDelSistema />);
    await screen.findByRole("heading", { name: "Parámetros del sistema" });

    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("No hay cambios para guardar.")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(1);
  });

  it("un campo vacío o con letras se señala junto al campo sin consultar al servidor", async () => {
    const simulado = simularRespuestas(respuesta(parametros()));
    renderConProveedores(<ParametrosDelSistema />);
    const horas = await screen.findByLabelText("Horas de trabajo por día (horas)");
    const plazo = screen.getByLabelText("Plazo de cancelación, solo torta (horas)");

    await userEvent.clear(horas);
    await userEvent.clear(plazo);
    await userEvent.type(plazo, "abc");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Ingresá un valor.")).toBeInTheDocument();
    expect(screen.getByText("Ingresá un número.")).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(1);
  });

  it("muestra junto a cada campo el error que devuelve el servidor", async () => {
    simularRespuestas(
      respuesta(parametros()),
      errorDelServidor(400, {
        errores: { horasTrabajoPorDia: ["Ingresá un valor entre 1 y 24."] },
      }),
    );
    renderConProveedores(<ParametrosDelSistema />);
    const campo = await screen.findByLabelText("Horas de trabajo por día (horas)");

    await userEvent.clear(campo);
    await userEvent.type(campo, "30");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Ingresá un valor entre 1 y 24.");
    expect(screen.queryByText("Guardamos los parámetros.")).not.toBeInTheDocument();
    expect(campo).toHaveAttribute("aria-invalid", "true");
  });

  it("descartar vuelve a los valores guardados", async () => {
    simularRespuestas(respuesta(parametros()));
    renderConProveedores(<ParametrosDelSistema />);
    const campo = await screen.findByLabelText("Horas de trabajo por día (horas)");
    expect(screen.getByRole("button", { name: "Descartar cambios" })).toBeDisabled();

    await userEvent.clear(campo);
    await userEvent.type(campo, "3");
    await userEvent.click(screen.getByRole("button", { name: "Descartar cambios" }));

    expect(campo).toHaveValue("8");
  });

  it("si falla la carga, muestra el mensaje del servidor y deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { erroresGenerales: ["No pudimos cargar los parámetros."] }),
      respuesta(parametros()),
    );
    renderConProveedores(<ParametrosDelSistema />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cargar los parámetros.");
    await userEvent.click(screen.getByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("heading", { name: "Parámetros del sistema" })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
