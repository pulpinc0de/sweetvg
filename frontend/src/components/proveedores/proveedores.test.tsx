import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Vidriera } from "@/components/vidriera/Vidriera";
import { falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { AltaDeProveedor } from "./AltaDeProveedor";
import { FichaProveedor, FichaProveedorPorRuta } from "./FichaProveedor";
import { ListadoProveedores } from "./ListadoProveedores";

const push = vi.hoisted(() => vi.fn());
let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({ id: "p1" }),
  useSearchParams: () => parametros,
}));

const admin = { id: "u1", nombre: "Vane", rol: "Administrador" };
const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "p1",
  nombre: "El Molino",
  contacto: null,
  email: "ventas@molino.com",
  telefono: "3751000001",
  observaciones: null,
  activo: true,
  insumos: [],
  calificacion: null,
  restricciones: { modificar: null, darDeBaja: null },
  ...cambios,
});
const pagina = (items: unknown[], total = items.length, limite = 15) => ({ items, total, pagina: 1, limite });
const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);

beforeEach(() => {
  parametros = new URLSearchParams();
  push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

describe("listado de proveedores", () => {
  const rutas = (proveedores: unknown, rol = "Administrador") => ({
    "GET auth/yo": { ...admin, rol },
    "GET proveedores": proveedores,
  });

  it("lista, filtra, busca y pagina", async () => {
    const llamadas = simularApi(
      rutas(
        pagina([ficha({ contacto: "Carlos" }), ficha({ id: "p2", nombre: "Viejo", activo: false })], 30, 0),
      ),
    );
    renderConProveedores(<ListadoProveedores />);
    const pedido = () => String(llamadas.mock.calls.at(-1)?.[0]);

    expect(await screen.findByRole("link", { name: "El Molino" })).toBeInTheDocument();
    expect(screen.getByText("Carlos")).toBeInTheDocument();
    expect(screen.getByText("Dado de baja")).toBeInTheDocument();
    await tocar("Siguiente");
    await waitFor(() => expect(pedido()).toContain("pagina=2"));
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Inactivo");
    await waitFor(() => expect(pedido()).toContain("estado=Inactivo"));
    await escribir(/Buscar por nombre/, "mo");
    await waitFor(() => expect(pedido()).toContain("busqueda=mo"));
  });

  it("sin proveedores o sin coincidencias lo dice", async () => {
    simularApi(rutas(pagina([]), "Empleado"));
    renderConProveedores(<ListadoProveedores />);

    expect(await screen.findByText("Todavía no hay proveedores")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Registrar proveedor" })).not.toBeInTheDocument();
    await escribir(/Buscar por nombre/, "zz");
    expect(await screen.findByText(/No se encontraron proveedores/)).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i ofrece reintentar solo si sirve", async (estado, reintentos) => {
    const llamadas = simularApi(rutas(falla(estado, { erroresGenerales: ["No se pudo."] })));
    renderConProveedores(<ListadoProveedores />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("alta de proveedor", () => {
  const completar = async () => {
    await escribir(/^Nombre o razón/, "El Molino");
    await escribir(/^Correo/, "a@b.com");
    await escribir(/^Teléfono/, "3751000001");
    await tocar("Guardar proveedor");
  };

  it("exige los datos, confirma y va a la ficha", async () => {
    simularApi({ "POST proveedores": ficha() });
    renderConProveedores(<AltaDeProveedor />);
    await tocar("Cancelar");
    expect(push).toHaveBeenCalledWith("/panel/proveedores");
    await tocar("Guardar proveedor");
    expect(await screen.findByText("Ingresá el nombre del proveedor.")).toBeInTheDocument();

    await completar();
    await tocar("Volver");
    await tocar("Guardar proveedor");
    await tocar("Sí, guardar proveedor");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/panel/proveedores/p1?alta=1"));
  });

  it("muestra el rechazo del servidor", async () => {
    simularApi({ "POST proveedores": falla(422, { errores: { email: ["Ya está registrado."] } }) });
    renderConProveedores(<AltaDeProveedor />);

    await completar();
    await tocar("Sí, guardar proveedor");

    expect(await screen.findByText("Ya está registrado.")).toBeInTheDocument();
  });
});

describe("ficha de proveedor", () => {
  const rutas = (datos: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
    "GET auth/yo": admin,
    "GET proveedores/p1": ficha(datos),
    ...extra,
  });
  const dibujar = (datos?: Record<string, unknown>, extra?: Record<string, unknown>) => {
    const llamadas = simularApi(rutas(datos, extra));
    renderConProveedores(<FichaProveedorPorRuta />);
    return llamadas;
  };

  it("recién creado se avisa, se edita y se guarda", async () => {
    parametros = new URLSearchParams("alta=1");
    dibujar({}, { "PATCH proveedores/p1": ficha() });
    expect(await screen.findByText("El proveedor se registró.")).toBeInTheDocument();

    await tocar("Editar proveedor");
    await tocar("Cancelar");
    await tocar("Editar proveedor");
    await tocar("Guardar cambios");
    await tocar("Sí, guardar cambios");

    expect(await screen.findByText("Los cambios se guardaron.")).toBeInTheDocument();
  });

  it("muestra la calificación de varios encargos y los insumos dados de baja", async () => {
    dibujar({
      calificacion: { despacho: 5, precio: 3, calidad: 4, general: 4, cantidad: 2 },
      insumos: [{ id: "i1", nombre: "Harina", activo: false }],
    });

    expect(await screen.findByText(/2 encargos calificados/)).toBeInTheDocument();
    expect(screen.getByText("Dado de baja")).toBeInTheDocument();
  });

  it("da de baja, mostrando antes el rechazo", async () => {
    let intentos = 0;
    dibujar(
      {},
      { "POST proveedores/p1/dar-de-baja": () => (intentos++ ? ficha() : motivo("Es el único.")) },
    );

    await tocar("Dar de baja proveedor");
    await tocar("Confirmar baja");
    expect(await screen.findByText("Es el único.")).toBeInTheDocument();
    await tocar("Cancelar");
    await tocar("Dar de baja proveedor");
    await tocar("Confirmar baja");

    expect(await screen.findByText("El proveedor se dio de baja.")).toBeInTheDocument();
  });

  it("reactiva", async () => {
    dibujar({ activo: false }, { "POST proveedores/p1/reactivar": ficha() });

    await tocar("Reactivar proveedor");
    await tocar("Cancelar");
    await tocar("Reactivar proveedor");
    await userEvent.click(screen.getAllByRole("button", { name: "Reactivar proveedor" }).at(-1)!);

    expect(await screen.findByText("El proveedor se reactivó.")).toBeInTheDocument();
  });

  it.each([
    [404, "No encontramos a este proveedor", 0],
    [500, "No se pudo.", 1],
    [403, "No se pudo.", 0],
  ])("ante un error %i", async (estado, texto, reintentos) => {
    const llamadas = simularApi(
      rutas({}, { "GET proveedores/p1": falla(estado, { erroresGenerales: ["No se pudo."] }) }),
    );
    renderConProveedores(<FichaProveedor id="p1" />);

    expect(await screen.findByText(texto)).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("vidriera", () => {
  const productos = [
    {
      id: "p1",
      nombre: "Chocotorta",
      unidadBase: "porción",
      stock: 4,
      escalas: [
        { id: "e8", unidadesRinde: 8, tiempoElaboracionHoras: 1.5 },
        { id: "e16", unidadesRinde: 16, tiempoElaboracionHoras: 3 },
      ],
    },
  ];
  const calculo = {
    unidadesAAgregar: 8,
    sePuedeRegistrar: true,
    insumos: [
      {
        insumoId: "i1",
        nombre: "Crema",
        unidad: "kg",
        necesario: 1,
        disponible: 5,
        alcanza: true,
        tieneVencidos: true,
      },
    ],
  };
  const existencia = { id: "p1", nombre: "Chocotorta", unidadBase: "porción", stock: 4, esCompuesto: false };
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET stock-vidriera/produccion/productos": productos,
    "GET stock-vidriera/existencias": [existencia],
    "POST stock-vidriera/produccion/calcular": calculo,
    ...extra,
  });
  const preparar = async () => {
    await userEvent.selectOptions(await screen.findByLabelText(/^Producto elaborado/), "p1");
    await userEvent.selectOptions(screen.getByLabelText(/^Escala/), "e16");
    await tocar("Ver qué se descuenta");
  };

  it("registra la producción y avisa lo que haya que avisar", async () => {
    simularApi(
      rutas({
        "POST stock-vidriera/produccion": {
          stockNuevo: 12,
          desglose: [{ presentacion: "Entera", cantidad: 1 }, { presentacion: "Porción", cantidad: 4 }],
          unidadesAgregadas: 8,
          avisos: ["La crema quedó bajo el mínimo."],
        },
      }),
    );
    renderConProveedores(<Vidriera />);
    await preparar();
    expect(await screen.findByText("Tiene lotes vencidos para dar de baja")).toBeInTheDocument();

    await tocar("Confirmar producción");
    await tocar("Cancelar");
    await tocar("Confirmar producción");
    await tocar("Registrar producción");

    expect(await screen.findByText(/Ahora hay 12 porción \(1 × Entera y 4 × Porción\)/)).toBeInTheDocument();
    expect(screen.getByText("La crema quedó bajo el mínimo.")).toBeInTheDocument();
  });

  it("valida las tandas", async () => {
    simularApi(rutas());
    renderConProveedores(<Vidriera />);
    const tandas = await screen.findByLabelText("Tandas");

    await userEvent.clear(tandas);
    await userEvent.type(tandas, "1,5");

    expect(screen.getByText("Ingresá un número entero.")).toBeInTheDocument();
  });

  it.each([
    ["POST stock-vidriera/produccion/calcular", false],
    ["POST stock-vidriera/produccion", true],
  ])("muestra el rechazo de %s", async (ruta, confirmar) => {
    simularApi(rutas({ [ruta]: motivo("No alcanza la crema.") }));
    renderConProveedores(<Vidriera />);
    await preparar();
    if (confirmar) {
      await tocar("Confirmar producción");
      await tocar("Registrar producción");
    }

    expect(await screen.findByText("No alcanza la crema.")).toBeInTheDocument();
  });

  const irAMerma = () => userEvent.click(screen.getByRole("tab", { name: "Registrar merma" }));

  it("registra una merma", async () => {
    simularApi(rutas({ "POST stock-vidriera/mermas": { stockNuevo: 2, desglose: [] } }));
    renderConProveedores(<Vidriera />);
    await irAMerma();
    await tocar("Registrar merma");
    expect(screen.getByText("Elegí el producto.")).toBeInTheDocument();
    expect(screen.getByText("Contá el motivo de la merma.")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText(/^Producto/), "p1");
    await escribir(/^Cantidad perdida \(en porción\)/, "2");
    await escribir(/^Motivo/, "Se cayó");
    await tocar("Registrar merma");
    await tocar("Cancelar");
    await tocar("Registrar merma");
    await tocar("Confirmar merma");

    expect(await screen.findByText("La merma se registró. Ahora hay 2 porción.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Registrar producción" }));
    expect(await screen.findByLabelText(/^Producto elaborado/)).toBeInTheDocument();
  });

  it.each([
    [
      falla(422, {
        errores: { productoId: ["Ya no está."], cantidad: ["Es mucho."], motivo: ["Muy corto."] },
      }),
      ["Ya no está.", "Es mucho.", "Muy corto."],
    ],
    [motivo("No se registró."), ["No se registró."]],
  ])("muestra el rechazo de la merma (%#)", async (respuesta, textos) => {
    simularApi(rutas({ "POST stock-vidriera/mermas": respuesta }));
    renderConProveedores(<Vidriera />);
    await irAMerma();
    await userEvent.selectOptions(await screen.findByLabelText(/^Producto/), "p1");
    await escribir(/^Cantidad perdida/, "9");
    await escribir(/^Motivo/, "x");
    await tocar("Registrar merma");

    await tocar("Confirmar merma");

    for (const texto of textos) expect(await screen.findByText(texto)).toBeInTheDocument();
  });

  it.each([
    ["Registrar producción", "GET stock-vidriera/produccion/productos", "Cargando los productos…"],
    ["Registrar merma", "GET stock-vidriera/existencias", "Cargando la vidriera…"],
  ])("en %s cubre carga, vacío y error", async (pestana, ruta, cargando) => {
    const ver = async (respuesta: unknown) => {
      const llamadas = simularApi(rutas({ [ruta]: respuesta }));
      const vista = renderConProveedores(<Vidriera />);
      await userEvent.click(screen.getByRole("tab", { name: pestana }));
      return { llamadas, ...vista };
    };

    const esperando = await ver(sinResponder);
    expect(screen.getByText(cargando)).toBeInTheDocument();
    esperando.unmount();

    const vacio = await ver([]);
    expect(await screen.findByText(/No hay productos/)).toBeInTheDocument();
    vacio.unmount();

    const conError = await ver(motivo("Sin datos."));
    expect(await screen.findByText("Sin datos.")).toBeInTheDocument();
    await reintentar(conError.llamadas);
  });
});

describe("vidriera: cambios mientras la pantalla está abierta", () => {
  const producto = {
    id: "p1",
    nombre: "Chocotorta",
    unidadBase: "porción",
    stock: 4,
    esCompuesto: false,
    escalas: [{ id: "e8", unidadesRinde: 8, tiempoElaboracionHoras: 1 }],
  };
  const otro = { ...producto, id: "p2", nombre: "Budín" };
  const resultado = { stockNuevo: 9, desglose: [], unidadesAgregadas: 8, avisos: [] };

  it("al dejar de elegir el producto se vacía la escala", async () => {
    simularApi({ "GET stock-vidriera/produccion/productos": [producto] });
    renderConProveedores(<Vidriera />);
    const lista = await screen.findByLabelText(/^Producto elaborado/);

    await userEvent.selectOptions(lista, "p1");
    await userEvent.selectOptions(lista, "");

    expect(screen.getByLabelText(/^Escala/)).toBeDisabled();
  });

  it("registra aunque el producto salga de la lista con la confirmación abierta", async () => {
    simularApi({
      "GET stock-vidriera/produccion/productos": [producto],
      "POST stock-vidriera/produccion/calcular": {
        unidadesAAgregar: 8,
        sePuedeRegistrar: true,
        insumos: [],
      },
      "POST stock-vidriera/produccion": resultado,
    });
    const { cliente } = renderConProveedores(<Vidriera />);
    await userEvent.selectOptions(await screen.findByLabelText(/^Producto elaborado/), "p1");
    await tocar("Ver qué se descuenta");
    await tocar("Confirmar producción");

    act(() => cliente.setQueryData(["stock-vidriera", "produccion", "productos"], [otro]));
    await new Promise((listo) => setTimeout(listo, 20));
    await tocar("Registrar producción");

    expect(await screen.findByText(/La producción se registró. Ahora hay 9/)).toBeInTheDocument();
  });

  it("lo mismo con una merma", async () => {
    simularApi({
      "GET stock-vidriera/existencias": [producto],
      "POST stock-vidriera/mermas": resultado,
    });
    const { cliente } = renderConProveedores(<Vidriera />);
    await userEvent.click(screen.getByRole("tab", { name: "Registrar merma" }));
    await userEvent.selectOptions(await screen.findByLabelText(/^Producto/), "p1");
    await escribir(/^Cantidad perdida/, "1");
    await escribir(/^Motivo/, "Se cayó");
    await tocar("Registrar merma");

    act(() => cliente.setQueryData(["stock-vidriera", "existencias", "", ""], [otro]));
    await new Promise((listo) => setTimeout(listo, 20));
    await tocar("Confirmar merma");

    expect(await screen.findByText(/La merma se registró. Ahora hay 9/)).toBeInTheDocument();
  });
});
