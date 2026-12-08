import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EncabezadoTienda } from "@/components/tienda/EncabezadoTienda";
import { MiPerfil } from "@/components/tienda/MiPerfil";
import { falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { CambioDeContrasenaDelPanel } from "./CambioObligatorio";
import { InicioDelPanel } from "./InicioDelPanel";
import { MiPerfilPanel } from "./MiPerfilPanel";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/",
}));
// Las tarjetas y avisos del inicio tienen sus propias pruebas.
vi.mock("./ResumenDelInicio", () => ({ ResumenDelInicio: () => <p>Resumen</p> }));
vi.mock("@/components/insumos/AvisoDeStockBajo", () => ({ AvisoDeStockBajo: () => null }));
vi.mock("@/components/pedidos/AvisoDeCancelaciones", () => ({ AvisoDeCancelaciones: () => null }));
vi.mock("@/components/pedidos/AvisoDeInsumos", () => ({ AvisoDeInsumos: () => null }));

const perfil = (cambios: Record<string, unknown> = {}) => ({
  id: "u1",
  personaId: "p1",
  nombre: "Vane",
  apellido: "Gamón",
  email: "v@x.com",
  telefono: null,
  rol: "Administrador",
  cambioObligatorio: false,
  ...cambios,
});

afterEach(() => vi.unstubAllGlobals());

describe.each([
  ["MiPerfil", MiPerfil],
  ["MiPerfilPanel", MiPerfilPanel],
])("%s", (_nombre, Componente) => {
  it("muestra carga mientras consulta", () => {
    simularApi({ "GET auth/yo": sinResponder });
    renderConProveedores(<Componente />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando tu perfil");
  });

  it("sin sesión invita a ingresar", async () => {
    const llamadas = simularApi({ "GET auth/yo": falla(401) });
    renderConProveedores(<Componente />);

    await userEvent.click(await screen.findByRole("button", { name: "Intentar de nuevo" }));

    expect(screen.getByText("Ingresá para ver tu perfil.")).toBeInTheDocument();
    await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(1));
  });

  it("si el servidor falla muestra el motivo", async () => {
    simularApi({ "GET auth/yo": falla(500, { erroresGenerales: ["Se cayó."] }) });
    renderConProveedores(<Componente />);

    expect(await screen.findByText("Se cayó.")).toBeInTheDocument();
  });

  it("muestra los datos", async () => {
    simularApi({ "GET auth/yo": perfil() });
    renderConProveedores(<Componente />);

    expect(await screen.findByText("Vane Gamón")).toBeInTheDocument();
    expect(screen.getByText("Sin teléfono")).toBeInTheDocument();
  });
});

it("solo el administrador edita sus datos desde el panel", async () => {
  simularApi({ "GET auth/yo": perfil({ rol: "Empleado" }) });
  renderConProveedores(<MiPerfilPanel />);

  expect(await screen.findByText(/pedíselo al Administrador/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Editar mis datos" })).not.toBeInTheDocument();
});

describe("encabezado de la tienda", () => {
  const mostrar = (yo: unknown, unidades = 0) => {
    simularApi({ "GET auth/yo": yo, "GET carrito": { cantidadTotal: unidades, items: [] } });
    renderConProveedores(<EncabezadoTienda />);
  };

  it("a un visitante le ofrece ingresar", async () => {
    mostrar(falla(401));

    expect(await screen.findByRole("link", { name: "Crear cuenta" })).toBeInTheDocument();
  });

  it("lleva a las secciones de la tienda y marca la actual", () => {
    mostrar(falla(401));

    const secciones = screen.getByRole("navigation", { name: "Secciones de la tienda" });
    expect(within(secciones).getAllByRole("link").map((enlace) => enlace.textContent)).toEqual([
      "Inicio",
      "Más vendidos",
      "Vidriera",
      "Nosotros",
      "Preguntas frecuentes",
    ]);
    expect(within(secciones).getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    // Más vendidos y Nosotros son secciones de la portada; solo la vidriera es otra pantalla.
    expect(within(secciones).getByRole("link", { name: "Más vendidos" })).toHaveAttribute("href", "/#mas-vendidos");
    expect(within(secciones).getByRole("link", { name: "Nosotros" })).toHaveAttribute("href", "/#nosotros");
    expect(within(secciones).getByRole("link", { name: "Preguntas frecuentes" })).toHaveAttribute(
      "href",
      "/#preguntas-frecuentes",
    );
    expect(within(secciones).getByRole("link", { name: "Vidriera" })).toHaveAttribute("href", "/vidriera");
    expect(within(secciones).queryByRole("link", { name: "Tortas" })).not.toBeInTheDocument();
  });

  it("mientras no sabe quién es no ofrece nada", () => {
    mostrar(sinResponder);

    expect(screen.queryByRole("link", { name: "Ingresar" })).not.toBeInTheDocument();
  });

  it.each([
    [1, "1 unidad en el carrito"],
    [3, "3 unidades en el carrito"],
  ])("a un cliente le muestra su carrito (%i)", async (unidades, texto) => {
    mostrar(perfil({ rol: "Cliente" }), unidades);

    expect(await screen.findByLabelText(texto)).toBeInTheDocument();
  });

  it("a quien trabaja en el local lo manda al panel", async () => {
    mostrar(perfil({ rol: "Empleado" }));

    expect(await screen.findByRole("link", { name: "Ir al panel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });
});

describe("cambio de contraseña del panel", () => {
  it("avisa si la clave es provisoria y al cambiarla va al inicio", async () => {
    const usuario = userEvent.setup();
    simularApi({
      "GET auth/yo": perfil({ cambioObligatorio: true }),
      "POST auth/cambiar-contrasena": { mensaje: "Listo." },
    });
    renderConProveedores(<CambioDeContrasenaDelPanel />);

    expect(await screen.findByText(/contraseña provisoria/)).toBeInTheDocument();
    await usuario.type(screen.getByLabelText(/Contraseña actual/), "a");
    await usuario.type(screen.getByLabelText(/^Contraseña nueva/), "Nueva2026");
    await usuario.type(screen.getByLabelText(/Repetí/), "Nueva2026");
    await usuario.click(screen.getByRole("button", { name: "Cambiar contraseña" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/panel"));
  });
});

describe("inicio del panel", () => {
  it("no muestra nada hasta saber quién es", () => {
    simularApi({ "GET auth/yo": sinResponder });
    const { container } = renderConProveedores(<InicioDelPanel />);

    expect(container).toBeEmptyDOMElement();
  });

  it("saluda y muestra el resumen", async () => {
    simularApi({ "GET auth/yo": perfil() });
    renderConProveedores(<InicioDelPanel />);

    expect(await screen.findByRole("heading", { name: "Hola, Vane" })).toBeInTheDocument();
    expect(screen.getByText("Resumen")).toBeInTheDocument();
  });
});
