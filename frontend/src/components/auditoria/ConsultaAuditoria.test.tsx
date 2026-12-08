import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import type { DetalleDeAccion, ListadoAuditoria, OpcionesAuditoria } from "@/types/auditoria";
import { ConsultaAuditoria } from "./ConsultaAuditoria";

const accion = {
  id: "a1",
  fechaHora: "2026-11-14T15:00:00.000Z",
  usuario: "Vanesa Gamón",
  tipo: "Modificacion",
  tipoEtiqueta: "Modificación",
  entidad: "Proveedor",
  entidadEtiqueta: "Proveedor",
  registro: "3f2a9b10-0000-4000-8000-000000000000",
  campos: 2,
};

const listado = (cambios: Partial<ListadoAuditoria> = {}): ListadoAuditoria => ({
  filtros: { desde: "2026-10-16", hasta: "2026-11-14" },
  items: [accion],
  total: 1,
  pagina: 1,
  limite: 50,
  ...cambios,
});

const opciones: OpcionesAuditoria = {
  tipos: [
    { valor: "Alta", etiqueta: "Alta" },
    { valor: "Modificacion", etiqueta: "Modificación" },
  ],
  entidades: [{ valor: "Proveedor", etiqueta: "Proveedor" }],
  usuarios: [
    { valor: "sistema", etiqueta: "Sistema" },
    { valor: "u1", etiqueta: "Vanesa Gamón" },
  ],
};

const detalle: DetalleDeAccion = {
  ...accion,
  direccionIP: "190.1.2.3",
  detalle: [
    { campo: "telefono", valorAnterior: "3751000000", valorNuevo: "3751999999", protegido: false },
    { campo: "contrasena", valorAnterior: null, valorNuevo: null, protegido: true },
  ],
};

/** Responde según la ruta: opciones, detalle o el listado. */
function simularApi(...listados: ListadoAuditoria[]) {
  const pendientes = [...listados];
  const simulado = vi.fn((ruta: string) => {
    const texto = String(ruta);
    const cuerpo = texto.includes("auditoria/opciones")
      ? opciones
      : texto.includes("auditoria/a1")
        ? detalle
        : pendientes.length > 1
          ? pendientes.shift()
          : pendientes[0];
    return Promise.resolve(
      new Response(JSON.stringify(cuerpo), { status: 200, headers: { "content-type": "application/json" } }),
    );
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}

afterEach(() => vi.unstubAllGlobals());

describe("ConsultaAuditoria", () => {
  it("lista las acciones del período con quién, qué y sobre qué dato", async () => {
    simularApi(listado());
    renderConProveedores(<ConsultaAuditoria />);

    expect(await screen.findByRole("cell", { name: "Vanesa Gamón" })).toBeInTheDocument();
    const fila = screen.getByRole("cell", { name: "Vanesa Gamón" }).closest("tr")!;
    expect(within(fila).getByText("Modificación")).toBeInTheDocument();
    expect(within(fila).getByText("Proveedor")).toBeInTheDocument();
    expect(within(fila).getByText("3f2a9b10…")).toBeInTheDocument();
    expect(screen.getByText("Período: 16/10/2026 al 14/11/2026")).toBeInTheDocument();
  });

  it("muestra el detalle con los valores anteriores y nuevos, sin mostrar datos protegidos", async () => {
    simularApi(listado());
    renderConProveedores(<ConsultaAuditoria />);

    await userEvent.click(await screen.findByRole("button", { name: /Ver el detalle de la acción/ }));

    const dialogo = await screen.findByRole("dialog", { name: "Detalle de la acción" });
    expect(await within(dialogo).findByText("190.1.2.3")).toBeInTheDocument();
    expect(within(dialogo).getByText("3751000000")).toBeInTheDocument();
    expect(within(dialogo).getByText("3751999999")).toBeInTheDocument();
    expect(within(dialogo).getByText("Cambió (dato protegido)")).toBeInTheDocument();
  });

  it("aplica los filtros al buscar", async () => {
    const simulado = simularApi(listado(), listado());
    renderConProveedores(<ConsultaAuditoria />);
    await screen.findByRole("cell", { name: "Vanesa Gamón" });

    await userEvent.selectOptions(screen.getByLabelText("Usuario"), "sistema");
    await userEvent.selectOptions(screen.getByLabelText("Tipo de acción"), "Alta");
    await userEvent.click(screen.getByRole("button", { name: "Buscar" }));

    await vi.waitFor(() =>
      expect(
        simulado.mock.calls.some(
          ([ruta]) => String(ruta).includes("usuarioId=sistema") && String(ruta).includes("tipo=Alta"),
        ),
      ).toBe(true),
    );
  });

  it("sin acciones, distingue si hay filtros o no", async () => {
    simularApi(listado({ items: [], total: 0 }));
    renderConProveedores(<ConsultaAuditoria />);

    expect(await screen.findByText("No hay acciones registradas.")).toBeInTheDocument();
  });
});
