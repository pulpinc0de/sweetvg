import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { ResumenDelInicio } from "./ResumenDelInicio";

const resumen = (cambios: { enRiesgo?: number; alerta?: boolean } = {}) => ({
  pedidos: { enCurso: 7, listosParaEntregar: 2, seRetiranEstaSemana: 4 },
  produccion: {
    porEmpezar: 3,
    enProduccion: 2,
    enRiesgo: cambios.enRiesgo ?? 1,
    semana: {
      desde: "2026-11-16",
      hasta: "2026-11-22",
      pedidos: 8,
      capacidadMaxima: 10,
      alerta: cambios.alerta ?? true,
    },
  },
});

const lotes = { porVencer: 5, vencidos: 1, diasAlerta: 15 };

/** Responde según la dirección: el resumen de pedidos y el de lotes se piden a la vez. */
function simularServidor(respuestas: { resumen?: [number, unknown]; lotes?: [number, unknown] } = {}) {
  const [estadoResumen, cuerpoResumen] = respuestas.resumen ?? [200, resumen()];
  const [estadoLotes, cuerpoLotes] = respuestas.lotes ?? [200, lotes];
  const json = (status: number, cuerpo: unknown) =>
    Promise.resolve(
      new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } }),
    );
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url.endsWith("/pedidos/resumen-inicio")
        ? json(estadoResumen, cuerpoResumen)
        : json(estadoLotes, cuerpoLotes),
    ),
  );
}

const errorInterno = {
  statusCode: 500,
  codigo: "ERROR_INTERNO",
  errores: {},
  erroresGenerales: ["Ocurrió un problema de nuestro lado."],
};

/** El número que acompaña a una etiqueta dentro de una tarjeta. */
const numeroDe = (tarjeta: HTMLElement, etiqueta: string) =>
  within(tarjeta).getByText(etiqueta).parentElement?.querySelector("dd");

afterEach(() => vi.unstubAllGlobals());

describe("ResumenDelInicio", () => {
  it("muestra los números de pedidos, producción y lotes que calculó el servidor, y cada tarjeta lleva a su sección", async () => {
    simularServidor();
    renderConProveedores(<ResumenDelInicio />);

    const pedidos = await screen.findByRole("link", { name: /^Pedidos/ });
    expect(pedidos).toHaveAttribute("href", "/panel/pedidos");
    expect(await within(pedidos).findByText("en curso")).toBeInTheDocument();
    expect(numeroDe(pedidos, "en curso")).toHaveTextContent("7");
    expect(numeroDe(pedidos, "listos para entregar")).toHaveTextContent("2");
    expect(numeroDe(pedidos, "se retiran esta semana")).toHaveTextContent("4");

    const produccion = screen.getByRole("link", { name: /^Producción/ });
    expect(produccion).toHaveAttribute("href", "/panel/produccion");
    expect(numeroDe(produccion, "por empezar")).toHaveTextContent("3");
    expect(numeroDe(produccion, "en producción")).toHaveTextContent("2");
    expect(numeroDe(produccion, "en riesgo")).toHaveTextContent("1");
    expect(numeroDe(produccion, "carga de la semana")).toHaveTextContent("8 de 10");

    const deLotes = screen.getByRole("link", { name: /^Lotes de insumos/ });
    expect(deLotes).toHaveAttribute("href", "/panel/lotes-por-vencer");
    expect(await within(deLotes).findByText("vencen en los próximos 15 días")).toBeInTheDocument();
    expect(numeroDe(deLotes, "vencen en los próximos 15 días")).toHaveTextContent("5");
    expect(numeroDe(deLotes, "vencidos para dar de baja")).toHaveTextContent("1");
  });

  it("resalta lo que pide atención: pedidos en riesgo y lotes vencidos", async () => {
    simularServidor();
    renderConProveedores(<ResumenDelInicio />);

    const produccion = await screen.findByRole("link", { name: /^Producción/ });
    await within(produccion).findByText("en riesgo");
    expect(numeroDe(produccion, "en riesgo")).toHaveClass("text-error");
    expect(numeroDe(produccion, "carga de la semana")).toHaveClass("text-amber-text");
    const deLotes = screen.getByRole("link", { name: /^Lotes de insumos/ });
    await within(deLotes).findByText("vencidos para dar de baja");
    expect(numeroDe(deLotes, "vencidos para dar de baja")).toHaveClass("text-error");
  });

  it("sin nada atrasado, los números no se resaltan", async () => {
    simularServidor({ resumen: [200, resumen({ enRiesgo: 0, alerta: false })] });
    renderConProveedores(<ResumenDelInicio />);

    const produccion = await screen.findByRole("link", { name: /^Producción/ });
    await within(produccion).findByText("en riesgo");
    expect(numeroDe(produccion, "en riesgo")).not.toHaveClass("text-error");
    expect(numeroDe(produccion, "carga de la semana")).not.toHaveClass("text-amber-text");
  });

  it("sin pedidos ni lotes para revisar, muestra ceros", async () => {
    const vacio = {
      pedidos: { enCurso: 0, listosParaEntregar: 0, seRetiranEstaSemana: 0 },
      produccion: {
        porEmpezar: 0,
        enProduccion: 0,
        enRiesgo: 0,
        semana: { desde: "2026-11-16", hasta: "2026-11-22", pedidos: 0, capacidadMaxima: 10, alerta: false },
      },
    };
    simularServidor({ resumen: [200, vacio], lotes: [200, { porVencer: 0, vencidos: 0, diasAlerta: 15 }] });
    renderConProveedores(<ResumenDelInicio />);

    const pedidos = await screen.findByRole("link", { name: /^Pedidos/ });
    await within(pedidos).findByText("en curso");
    expect(numeroDe(pedidos, "en curso")).toHaveTextContent("0");
    const produccion = screen.getByRole("link", { name: /^Producción/ });
    expect(numeroDe(produccion, "en riesgo")).toHaveTextContent("0");
    expect(numeroDe(produccion, "carga de la semana")).toHaveTextContent("0 de 10");
    const deLotes = screen.getByRole("link", { name: /^Lotes de insumos/ });
    await within(deLotes).findByText("vencidos para dar de baja");
    expect(numeroDe(deLotes, "vencidos para dar de baja")).toHaveTextContent("0");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si los números no se pueden traer, la tarjeta queda como acceso a la sección, sin mensaje de error", async () => {
    simularServidor({ resumen: [500, errorInterno] });
    renderConProveedores(<ResumenDelInicio />);

    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    const pedidos = await screen.findByRole("link", { name: /^Pedidos/ });
    expect(
      await within(pedidos).findByText("La agenda de los pedidos en curso y la búsqueda de cualquier pedido."),
    ).toBeInTheDocument();
    expect(pedidos).toHaveAttribute("href", "/panel/pedidos");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/No pudimos/)).toBeNull();
    // Las demás tarjetas muestran sus números igual.
    const deLotes = screen.getByRole("link", { name: /^Lotes de insumos/ });
    expect(await within(deLotes).findByText("vencidos para dar de baja")).toBeInTheDocument();
  });
});
