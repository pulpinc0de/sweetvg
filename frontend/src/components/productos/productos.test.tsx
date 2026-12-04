import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cuerpoEnviado, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { ActualizarPrecios } from "./ActualizarPrecios";
import { AltaDeProducto } from "./AltaDeProducto";
import { Categorias } from "./Categorias";
import { aDefinicion, sePuedeCalcular, valoresIniciales } from "./definicion";
import { DialogoCategoria } from "./DialogoCategoria";
import { FichaProducto, FichaProductoPorRuta } from "./FichaProducto";
import { FormularioProducto } from "./FormularioProducto";
import { ListadoProductos } from "./ListadoProductos";
import { PanelDeCostos } from "./PanelDeCostos";

const push = vi.hoisted(() => vi.fn());
let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({ id: "p1" }),
  useSearchParams: () => parametros,
}));

const kg = { id: "kg", sigla: "kg" };
const opciones = {
  categorias: [{ id: "c1", nombre: "Tortas" }],
  insumos: [
    { id: "i1", nombre: "Harina", precioVigente: 100, unidad: kg, unidadesPermitidas: [kg] },
    { id: "i2", nombre: "Moño", precioVigente: null, unidad: kg, unidadesPermitidas: [kg] },
  ],
  productosParaComponer: [
    { id: "p1", nombre: "Este mismo", unidadBase: "unidad" },
    { id: "p9", nombre: "Alfajor", unidadBase: "unidad" },
  ],
  costoManoObraHora: 3000,
  escalaMaximaMesaDulcePorDefecto: 60,
};
const presentacion = (cambios: Record<string, unknown> = {}) => ({
  id: "m1",
  nombre: "Entera",
  unidadesBase: 8,
  precioVenta: 900,
  costo: 500,
  precioBase: 750,
  margenReal: 80,
  debajoDelCosto: false,
  ...cambios,
});
const costos = (cambios: Record<string, unknown> = {}) => ({
  presentaciones: [presentacion()],
  costo: {
    componentes: 0,
    ingredientes: 200,
    manoDeObra: 100,
    indirectos: 0,
    total: 300,
    porUnidadBase: 50,
    unidadesRinde: 6,
  },
  faltantes: [],
  advertencias: [],
  ...cambios,
});
const linea = { insumo: { id: "i1", nombre: "Harina", activo: false }, cantidad: 0.5, unidad: kg };
const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "p1",
  nombre: "Torta",
  descripcion: null,
  categoria: { id: "c1", nombre: "Tortas" },
  tipoProducto: "Elaborado",
  vendeEnVidriera: true,
  vendeEnMesaDulce: false,
  unidadBase: "porción",
  escalaMaximaMesaDulce: 60,
  porcentajeGastosIndirectos: 10,
  porcentajeMargen: 50,
  activo: true,
  imagenes: [],
  descripcionElaboracion: null,
  escalas: [{ unidadesRinde: 6, tiempoElaboracionHoras: 1.5, esReferencia: true, insumos: [linea] }],
  componentes: [],
  insumosAdicionales: [],
  costos: costos(),
  advertencias: [],
  restricciones: { modificar: null, desactivar: null, reactivar: null, agregarImagen: null },
  ...cambios,
});
const pagina = (items: unknown[], total = items.length, limite = 15) => ({ items, total, pagina: 1, limite });
const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const campo = (etiqueta: RegExp, indice = 0) => screen.getAllByLabelText(etiqueta)[indice];
const escribir = (etiqueta: RegExp, texto: string, indice = 0) =>
  userEvent.type(campo(etiqueta, indice), texto);
const elegir = (etiqueta: RegExp, valor: string, indice = 0) =>
  userEvent.selectOptions(campo(etiqueta, indice), valor);
const botones = (name: string) => screen.getAllByRole("button", { name });
const ultimo = (name: string) => botones(name).at(-1)!;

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

describe("definición del producto", () => {
  it("al calcular completa lo que falta y descarta las líneas a medias", () => {
    const valores = valoresIniciales();
    valores.presentaciones[0].precioVenta = "";

    const provisoria = aDefinicion(valores, false);

    expect(provisoria.nombre).toBe("Producto nuevo");
    expect(provisoria.escalas?.[0].insumos).toEqual([]);
    expect(aDefinicion(valores, true).escalas?.[0].insumos).toHaveLength(1);
    expect(sePuedeCalcular(provisoria)).toBe(false);
  });

  it("una caja necesita componentes para calcular", () => {
    const valores = { ...valoresIniciales(), tipoProducto: "Compuesto" as const };

    expect(sePuedeCalcular(aDefinicion(valores, false))).toBe(false);
    valores.componentes = [{ productoId: "p9", cantidad: "2" }];
    expect(sePuedeCalcular(aDefinicion(valores, false))).toBe(true);
    expect(sePuedeCalcular({ ...aDefinicion(valores, false), componentes: undefined })).toBe(false);
    expect(sePuedeCalcular({ ...aDefinicion(valores, false), presentaciones: [] })).toBe(false);
  });

  it("sin escalas no calcula", () => {
    const base = aDefinicion(valoresIniciales(), false);

    expect(sePuedeCalcular({ ...base, escalas: undefined })).toBe(false);
  });

  it("parte de la ficha, aunque no tenga receta", () => {
    const valores = valoresIniciales(
      ficha({
        descripcion: "Rica",
        descripcionElaboracion: "Horno",
        escalas: [],
        costos: costos({ presentaciones: [presentacion({ id: null, precioVenta: null })] }),
        componentes: [{ producto: { id: "p9" }, cantidad: 2 }],
      }) as never,
    );

    expect(valores.escalas).toHaveLength(1);
    expect(valores.presentaciones[0]).toMatchObject({ id: undefined, precioVenta: "" });
    expect(valores.componentes).toEqual([{ productoId: "p9", cantidad: "2" }]);
    expect(aDefinicion(valores, true).descripcion).toBe("Rica");
  });
});

describe("panel de costos", () => {
  it("sin datos explica qué falta y mientras calcula lo dice", () => {
    renderConProveedores(<PanelDeCostos costos={null} calculando />);

    expect(screen.getByText(/Completá una presentación/)).toBeInTheDocument();
    expect(screen.getByText("(calculando…)")).toBeInTheDocument();
  });

  it("muestra lo que no se pudo calcular y propone el precio base", async () => {
    const usar = vi.fn();
    renderConProveedores(
      <PanelDeCostos
        costos={
          costos({
            costo: { ...costos().costo, componentes: 80 },
            presentaciones: [
              presentacion({ nombre: "", debajoDelCosto: true }),
              presentacion({ costo: null, precioBase: null, precioVenta: null, margenReal: null }),
            ],
          }) as never
        }
        valorHora={3000}
        alUsarPrecioBase={usar}
      />,
    );

    expect(screen.getByText("Presentación 1")).toBeInTheDocument();
    expect(screen.getByText("Debajo del costo")).toBeInTheDocument();
    expect(screen.getByText("Productos que la componen")).toBeInTheDocument();
    await userEvent.click(boton("Usar el precio base"));
    expect(usar).toHaveBeenCalledWith(0, 750);
  });

  it("sin costo muestra solo las presentaciones", () => {
    renderConProveedores(<PanelDeCostos costos={costos({ costo: null }) as never} />);

    expect(screen.queryByText("Ingredientes")).not.toBeInTheDocument();
  });
});

describe("actualizar precios", () => {
  const resultado = (cambios: Record<string, unknown> = {}) => ({
    porcentaje: 10,
    redondeo: 100,
    precios: [
      {
        producto: "Torta",
        presentacion: "Entera",
        precioActual: 900,
        precioNuevo: 1000,
        costo: 500,
        margenResultante: 100,
        debajoDelCosto: false,
      },
      {
        producto: "Budín",
        presentacion: "Unidad",
        precioActual: 100,
        precioNuevo: 90,
        costo: null,
        margenResultante: null,
        debajoDelCosto: true,
      },
    ],
    ...cambios,
  });
  const vista = "POST productos/actualizacion-precios/vista-previa";
  const aplicar = "POST productos/actualizacion-precios";

  it("pide un porcentaje, muestra cómo quedan y actualiza", async () => {
    const llamadas = simularApi({
      "GET productos/opciones": opciones,
      [vista]: resultado(),
      [aplicar]: resultado(),
    });
    renderConProveedores(<ActualizarPrecios />);
    await tocar("Ver cómo quedan");
    expect(screen.getByText(/Ingresá un porcentaje/)).toBeInTheDocument();

    await waitFor(() => expect(campo(/Qué productos/)).toBeEnabled());
    await elegir(/Qué productos/, "c1");
    await escribir(/^Porcentaje/, "10");
    await tocar("Ver cómo quedan");
    expect(await screen.findByText(/redondeado a múltiplos/)).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, vista)).toEqual({ porcentaje: 10, categoriaId: "c1" });

    await tocar("Confirmar actualización");
    await tocar("Cancelar");
    await tocar("Confirmar actualización");
    await tocar("Actualizar precios");

    expect(await screen.findByText("Se actualizaron 2 precios.")).toBeInTheDocument();
  });

  it("describe una baja sin redondeo y muestra el rechazo al aplicar", async () => {
    simularApi({
      "GET productos/opciones": sinResponder,
      [vista]: resultado({ porcentaje: -5, redondeo: 0 }),
      [aplicar]: motivo("No se pudo."),
    });
    renderConProveedores(<ActualizarPrecios />);
    await escribir(/^Porcentaje/, "-5");
    await tocar("Ver cómo quedan");
    expect(await screen.findByText(/sin redondeo/)).toBeInTheDocument();

    await tocar("Confirmar actualización");
    await tocar("Actualizar precios");

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
  });

  it("marca el error del porcentaje que devuelve el servidor", async () => {
    simularApi({
      "GET productos/opciones": opciones,
      [vista]: falla(422, { errores: { porcentaje: ["Demasiado."] }, erroresGenerales: ["Revisalo."] }),
    });
    renderConProveedores(<ActualizarPrecios />);

    await escribir(/^Porcentaje/, "999");
    await tocar("Ver cómo quedan");

    expect(await screen.findByText("Demasiado.")).toBeInTheDocument();
    expect(screen.getByText("Revisalo.")).toBeInTheDocument();
  });
});

describe("categorías", () => {
  const categoria = (cambios: Record<string, unknown> = {}) => ({
    id: "c1",
    nombre: "Tortas",
    descripcion: null,
    cantidadProductos: 3,
    ...cambios,
  });
  const lista = "GET productos/categorias";

  it("sin categorías invita a crear la primera", async () => {
    simularApi({ [lista]: [], "POST productos/categorias": categoria({ nombre: "Tartas" }) });
    renderConProveedores(<Categorias />);
    await screen.findByText("Todavía no hay categorías");

    await userEvent.click(ultimo("Nueva categoría"));
    await tocar("Cancelar");
    await userEvent.click(botones("Nueva categoría")[0]);
    await tocar("Crear categoría");
    expect(screen.getByText("Escribí el nombre de la categoría.")).toBeInTheDocument();
    await escribir(/^Nombre/, "Tartas");
    await tocar("Crear categoría");
    expect(screen.getByText("Sin descripción")).toBeInTheDocument();
    await tocar("Volver");
    await tocar("Crear categoría");
    await tocar("Sí, crear categoría");

    expect(await screen.findByText("Se creó la categoría «Tartas».")).toBeInTheDocument();
  });

  it("modifica una categoría: sin cambios no, con cambios sí", async () => {
    simularApi({
      [lista]: [categoria(), categoria({ id: "c2", nombre: "Cajas", descripcion: "Dulces" })],
      "PATCH productos/categorias/c2": categoria({ id: "c2", nombre: "Cajitas" }),
    });
    renderConProveedores(<Categorias />);

    await tocar("Modificar Cajas");
    await tocar("Guardar cambios");
    expect(screen.getByText("No hay cambios para guardar.")).toBeInTheDocument();
    await userEvent.clear(campo(/^Nombre/));
    await escribir(/^Nombre/, "Cajitas");
    await userEvent.clear(campo(/^Descripción/));
    await tocar("Guardar cambios");
    expect(screen.getByText(/van a aparecer con el nombre/)).toBeInTheDocument();
    await tocar("Sí, guardar cambios");

    expect(await screen.findByText("Se guardaron los cambios de «Cajitas».")).toBeInTheDocument();
  });

  it.each([
    [falla(422, { errores: { nombre: ["Ya existe."], descripcion: ["Muy larga."] } }), "Ya existe."],
    [motivo("No se pudo."), "No se pudo."],
  ])("muestra el rechazo del servidor (%#)", async (respuesta, texto) => {
    simularApi({ "POST productos/categorias": respuesta });
    renderConProveedores(<DialogoCategoria abierto alCerrar={vi.fn()} />);
    await escribir(/^Nombre/, "Tortas");
    await escribir(/^Descripción/, "Algo");
    await tocar("Crear categoría");

    await tocar("Sí, crear categoría");

    expect(await screen.findByText(texto)).toBeInTheDocument();
  });

  it("mientras carga y si falla", async () => {
    simularApi({ [lista]: sinResponder });
    const vista = renderConProveedores(<Categorias />);
    expect(screen.getByText("Cargando las categorías…")).toBeInTheDocument();
    vista.unmount();

    const llamadas = simularApi({ [lista]: motivo("Sin categorías.") });
    renderConProveedores(<Categorias />);
    expect(await screen.findByText("Sin categorías.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("listado de productos", () => {
  const fila = (cambios: Record<string, unknown> = {}) => ({
    id: "p1",
    nombre: "Torta",
    categoria: { id: "c1", nombre: "Tortas" },
    vendeEnVidriera: true,
    vendeEnMesaDulce: true,
    presentaciones: [{ nombre: "Entera", precioVenta: 900 }],
    activo: true,
    ...cambios,
  });
  const rutas = (productos: unknown, rol = "Administrador") => ({
    "GET auth/yo": { id: "u1", nombre: "Vane", rol },
    "GET productos": productos,
    "GET productos/opciones": opciones,
    "POST productos/categorias": { id: "c2", nombre: "Tartas" },
  });

  it("lista, filtra, busca y pagina", async () => {
    const llamadas = simularApi(
      rutas(pagina([fila(), fila({ id: "p2", nombre: "Budín", activo: false })], 30, 0)),
    );
    renderConProveedores(<ListadoProductos />);
    const pedido = () =>
      String(llamadas.mock.calls.map(([url]) => url).filter((u) => u.startsWith("/api/productos?")).at(-1));

    expect(await screen.findByRole("link", { name: "Torta" })).toBeInTheDocument();
    expect(screen.getByText("Inactivo")).toBeInTheDocument();
    await userEvent.click(boton("Siguiente"));
    await waitFor(() => expect(pedido()).toContain("pagina=2"));
    await waitFor(() => expect(campo(/^Categoría/)).toBeEnabled());
    await elegir(/^Categoría/, "c1");
    await waitFor(() => expect(pedido()).toContain("categoriaId=c1"));
    await elegir(/^Estado/, "");
    await waitFor(() => expect(pedido()).not.toContain("estado="));
    await escribir(/Buscar por nombre/, "to");
    await waitFor(() => expect(pedido()).toContain("busqueda=to"));
  });

  it("el administrador puede crear una categoría desde acá", async () => {
    simularApi(rutas(pagina([])));
    renderConProveedores(<ListadoProductos />);
    expect(await screen.findByText(/No se encontraron productos/)).toBeInTheDocument();

    await tocar("Nueva categoría");
    await tocar("Cancelar");
    await tocar("Nueva categoría");
    await escribir(/^Nombre/, "Tartas");
    await tocar("Crear categoría");
    await tocar("Sí, crear categoría");

    expect(await screen.findByText(/Se creó la categoría «Tartas»/)).toBeInTheDocument();
  });

  it("un empleado ve los productos sin enlaces ni acciones", async () => {
    simularApi(rutas(pagina([fila()]), "Empleado"));
    renderConProveedores(<ListadoProductos />);

    expect(await screen.findByText("Torta")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Nuevo producto" })).not.toBeInTheDocument();
  });

  it("muestra el error y permite reintentar", async () => {
    const llamadas = simularApi({ ...rutas(motivo("Sin productos.")), "GET productos/opciones": sinResponder });
    renderConProveedores(<ListadoProductos />);

    expect(await screen.findByText("Sin productos.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("ficha de producto", () => {
  const rutas = (datos: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
    "GET productos/p1": ficha(datos),
    "GET productos/opciones": opciones,
    "POST productos/calcular": costos(),
    ...extra,
  });
  const dibujar = (datos?: Record<string, unknown>, extra?: Record<string, unknown>) => {
    const llamadas = simularApi(rutas(datos, extra));
    renderConProveedores(<FichaProductoPorRuta />);
    return llamadas;
  };

  it("recién creado muestra la receta con sus escalas", async () => {
    parametros = new URLSearchParams("alta=1");
    dibujar({
      descripcion: "Rica",
      descripcionElaboracion: "Hornear.",
      vendeEnMesaDulce: true,
      escalas: [
        { unidadesRinde: 6, tiempoElaboracionHoras: 1, esReferencia: true, insumos: [linea] },
        {
          unidadesRinde: 12,
          tiempoElaboracionHoras: 2,
          esReferencia: false,
          insumos: [{ ...linea, insumo: { id: "i2", nombre: "Moño", activo: true } }],
        },
      ],
    });

    expect(await screen.findByText("El producto se registró.")).toBeInTheDocument();
    expect(screen.getByText("Hornear.")).toBeInTheDocument();
    expect(screen.getByText("en la vidriera y como mesa dulce")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver histórico de precios" })).toBeInTheDocument();
  });

  it("una caja muestra lo que lleva", async () => {
    dibujar({
      tipoProducto: "Compuesto",
      componentes: [
        { producto: { id: "p9", nombre: "Alfajor", unidadBase: "unidad", activo: false }, cantidad: 6 },
        { producto: { id: "p8", nombre: "Cookie", unidadBase: "unidad", activo: true }, cantidad: 2 },
      ],
      insumosAdicionales: [linea],
      costos: costos({ presentaciones: [presentacion({ id: null })] }),
    });

    expect(await screen.findByText("Qué lleva")).toBeInTheDocument();
    expect(screen.getByText("Caja o pack")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver histórico de precios" })).not.toBeInTheDocument();
  });

  it("sin receta invita a cargarla", async () => {
    dibujar({ escalas: [] });

    expect(await screen.findByText(/Todavía no tiene receta/)).toBeInTheDocument();
  });

  it("se modifica y se guarda", async () => {
    dibujar({}, { "PATCH productos/p1": ficha({ advertencias: ["Quedó bajo el costo."] }) });

    await tocar("Modificar producto");
    await tocar("Cancelar");
    await tocar("Modificar producto");
    await tocar("Guardar cambios");
    await tocar("Sí, guardar cambios");

    expect(await screen.findByText("Los cambios se guardaron.")).toBeInTheDocument();
    expect(screen.getByText("Quedó bajo el costo.")).toBeInTheDocument();
  });

  it("desactiva, mostrando antes el rechazo", async () => {
    let intentos = 0;
    dibujar({}, { "POST productos/p1/desactivar": () => (intentos++ ? ficha() : motivo("En un pedido.")) });

    await tocar("Desactivar de la venta");
    await tocar("Confirmar desactivación");
    expect(await screen.findByText("En un pedido.")).toBeInTheDocument();
    await tocar("Cancelar");
    await tocar("Desactivar de la venta");
    await tocar("Confirmar desactivación");

    expect(await screen.findByText("El producto se desactivó.")).toBeInTheDocument();
  });

  it("reactiva mostrando los costos de hoy", async () => {
    dibujar(
      {
        activo: false,
        costos: costos({
          presentaciones: [
            presentacion(),
            presentacion({ id: "m2", nombre: "Porción", precioVenta: null, costo: null, margenReal: null }),
          ],
        }),
      },
      { "POST productos/p1/reactivar": ficha() },
    );

    await tocar("Reactivar producto");
    await tocar("Cancelar");
    await tocar("Reactivar producto");
    await tocar("Confirmar reactivación");

    expect(await screen.findByText("El producto se reactivó.")).toBeInTheDocument();
  });

  it.each([true, false])("explica por qué una acción no está disponible (activo: %s)", async (activo) => {
    dibujar({
      activo,
      restricciones: {
        modificar: "x",
        desactivar: "No se desactiva.",
        reactivar: "No se reactiva.",
        agregarImagen: "Ya tiene el máximo.",
      },
    });

    expect(await screen.findByText(activo ? "No se desactiva." : "No se reactiva.")).toBeInTheDocument();
    expect(screen.getByText("Ya tiene el máximo.")).toBeInTheDocument();
  });

  it("agrega y quita imágenes", async () => {
    // El servidor simulado recuerda si la imagen ya se quitó.
    let intentos = 0;
    let imagenes = [{ ruta: "a.jpg", url: "http://x/a.jpg" }];
    dibujar(
      {},
      {
        "GET productos/p1": () => ficha({ imagenes }),
        "POST productos/p1/imagenes": motivo("No se subió."),
        "POST productos/p1/imagenes/quitar": () => {
          if (!intentos++) return motivo("No se quitó.");
          imagenes = [];
          return ficha();
        },
      },
    );
    const entrada = await screen.findByLabelText("Elegir una imagen");
    const abrirSelector = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    await tocar("Agregar imagen");
    expect(abrirSelector).toHaveBeenCalled();
    abrirSelector.mockRestore();

    const pesada = new File(["x"], "g.png", { type: "image/png" });
    Object.defineProperty(pesada, "size", { value: 6 * 1024 * 1024 });
    await userEvent.upload(entrada, pesada);
    expect(screen.getByText(/supera los 5 MB/)).toBeInTheDocument();
    await userEvent.upload(entrada, new File(["x"], "a.png", { type: "image/png" }));
    expect(await screen.findByText("No se subió.")).toBeInTheDocument();

    await tocar("Quitar");
    await tocar("Volver");
    await tocar("Quitar");
    await tocar("Sí, quitar imagen");
    expect(await screen.findByText("No se quitó.")).toBeInTheDocument();
    await tocar("Quitar");
    await tocar("Sí, quitar imagen");
    await waitFor(() => expect(screen.getByText("Todavía no tiene imágenes.")).toBeInTheDocument());
    // Cerrar el selector sin elegir nada no sube nada.
    fireEvent.change(screen.getByLabelText("Elegir una imagen"), { target: { files: [] } });
  });

  it.each([
    [404, "No encontramos este producto", 0],
    [500, "No se pudo.", 1],
    [403, "No se pudo.", 0],
  ])("ante un error %i", async (estado, texto, reintentos) => {
    const llamadas = simularApi(
      rutas({}, { "GET productos/p1": falla(estado, { erroresGenerales: ["No se pudo."] }) }),
    );
    renderConProveedores(<FichaProducto id="p1" />);

    expect(await screen.findByText(texto)).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("formulario de producto", () => {
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET productos/opciones": opciones,
    "POST productos/calcular": costos(),
    ...extra,
  });
  const dibujar = async (extra?: Record<string, unknown>, datos?: Record<string, unknown>) => {
    const llamadas = simularApi(rutas(extra));
    const alGuardar = vi.fn();
    renderConProveedores(
      <FormularioProducto
        ficha={datos ? (ficha(datos) as never) : undefined}
        alGuardar={alGuardar}
        alCancelar={vi.fn()}
      />,
    );
    await screen.findByText("Datos del producto");
    return { llamadas, alGuardar };
  };
  const completarBasicos = async () => {
    await escribir(/^Nombre/, "Budín");
    await elegir(/^Categoría/, "c1");
    await escribir(/^Unidad base del stock/, "unidad");
    await escribir(/^Nombre/, "Entero", 1);
  };

  it("si no puede traer las opciones permite reintentar", async () => {
    const llamadas = simularApi(rutas({ "GET productos/opciones": motivo("Sin opciones.") }));
    renderConProveedores(<FormularioProducto alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    expect(await screen.findByText("Sin opciones.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("exige los datos obligatorios", async () => {
    await dibujar();

    await tocar("Guardar producto");

    expect(await screen.findByText("Elegí la categoría.")).toBeInTheDocument();
    expect(screen.getByText("Ingresá la unidad base.")).toBeInTheDocument();
  });

  it("arma una receta, calcula los costos y la guarda", async () => {
    const { llamadas, alGuardar } = await dibujar({ "POST productos": ficha() });
    await completarBasicos();
    await userEvent.click(screen.getByLabelText(/Como mesa dulce/));
    await tocar("Agregar presentación");
    await userEvent.click(botones("Quitar")[1]);
    await escribir(/^Rinde/, "6");
    await escribir(/^Horas de trabajo/, "1,5");
    await elegir(/^Insumo$/, "i1");
    await escribir(/^Cantidad/, "0,5");
    await tocar("Agregar insumo");
    await userEvent.click(ultimo("Quitar"));
    await tocar("Copiar la escala de referencia");
    await tocar("Agregar escala vacía");
    await userEvent.click(ultimo("Quitar escala"));
    await userEvent.click(ultimo("Quitar escala"));

    expect(await screen.findByText("Ingredientes", {}, { timeout: 3000 })).toBeInTheDocument();
    await userEvent.click(boton("Usar el precio base"));
    expect(campo(/^Precio de venta/)).toHaveValue("750");

    await tocar("Guardar producto");
    expect(await screen.findByText("Receta con 1 escala(s)")).toBeInTheDocument();
    await tocar("Volver");
    await tocar("Guardar producto");
    await tocar("Sí, guardar producto");

    await waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(cuerpoEnviado(llamadas, "POST productos")).toMatchObject({
      nombre: "Budín",
      escalaMaximaMesaDulce: 60,
    });
  });

  it("arma una caja con productos e insumos adicionales", async () => {
    const { llamadas } = await dibujar({ "POST productos": ficha() });
    await completarBasicos();
    await elegir(/^Cómo se hace/, "Compuesto");
    await userEvent.click(screen.getByLabelText(/En la vidriera/));
    await tocar("Agregar producto");
    await tocar("Agregar producto");
    await userEvent.click(ultimo("Quitar"));
    await elegir(/^Producto$/, "p9");
    await tocar("Agregar insumo adicional");
    await elegir(/^Insumo$/, "i2");

    await tocar("Guardar producto");
    expect(await screen.findByText("Caja o pack con 1 producto(s)")).toBeInTheDocument();
    await tocar("Sí, guardar producto");

    await waitFor(() => expect(cuerpoEnviado(llamadas, "POST productos")).toBeDefined());
  });

  it.each([
    [
      falla(422, {
        errores: {
          nombre: ["Repetido."],
          escalas: ["Falta una escala."],
          vendeEnVidriera: ["Elegí dónde."],
        },
      }),
      ["Repetido.", "Falta una escala.", "Elegí dónde."],
    ],
    [motivo("No se guardó."), ["No se guardó."]],
    [falla(500), ["Ocurrió un problema. Intentá de nuevo en unos minutos."]],
  ])("muestra el rechazo del servidor (%#)", async (respuesta, textos) => {
    await dibujar({ "POST productos": respuesta });
    await completarBasicos();
    await tocar("Guardar producto");
    await tocar("Sí, guardar producto");

    for (const texto of textos) expect(await screen.findByText(texto)).toBeInTheDocument();
  });

  it("crea una categoría sin salir del formulario y la deja elegida", async () => {
    const nueva = { id: "c2", nombre: "Tartas" };
    let creada = false;
    await dibujar({
      "GET productos/opciones": () =>
        creada ? { ...opciones, categorias: [...opciones.categorias, nueva] } : opciones,
      "POST productos/categorias": () => {
        creada = true;
        return nueva;
      },
    });
    await tocar("+ Nueva categoría");
    const dialogo = screen.getByRole("dialog");
    await userEvent.type(within(dialogo).getByLabelText(/^Nombre/), "Tartas");
    await tocar("Crear categoría");
    await tocar("Sí, crear categoría");

    await waitFor(() => expect(campo(/^Categoría/)).toHaveValue("c2"));
    await tocar("+ Nueva categoría");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
  });

  it("al modificar una caja no se ofrece a sí misma", async () => {
    await dibujar(
      {},
      {
        tipoProducto: "Compuesto",
        componentes: [{ producto: { id: "p9" }, cantidad: 2 }],
        insumosAdicionales: [linea],
      },
    );

    expect(screen.queryByRole("option", { name: /Este mismo/ })).not.toBeInTheDocument();
  });

  it("el alta va a la ficha y al cancelar vuelve al listado", async () => {
    simularApi(rutas({ "POST productos": ficha() }));
    renderConProveedores(<AltaDeProducto />);
    await tocar("Cancelar");
    expect(push).toHaveBeenCalledWith("/panel/productos");

    await completarBasicos();
    await tocar("Guardar producto");
    await tocar("Sí, guardar producto");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/panel/productos/p1?alta=1"));
  });
});

it("el resumen de la categoría muestra que antes no tenía descripción", async () => {
  renderConProveedores(
    <DialogoCategoria
      abierto
      categoria={{ id: "c1", nombre: "Tortas", descripcion: null, cantidadProductos: 0 }}
      alCerrar={vi.fn()}
    />,
  );

  // En la pantalla el diálogo se monta cerrado y toma los datos al abrirse; acá se escriben.
  await escribir(/^Nombre/, "Tortas");
  await escribir(/^Descripción/, "Con relleno");
  await tocar("Guardar cambios");

  expect(await screen.findByText("Sin descripción")).toBeInTheDocument();
});

it("al dejar sin elegir un insumo, se vacía su unidad", async () => {
  simularApi({ "GET productos/opciones": opciones, "POST productos/calcular": costos() });
  renderConProveedores(<FormularioProducto alGuardar={vi.fn()} alCancelar={vi.fn()} />);
  await screen.findByText("Datos del producto");

  await elegir(/^Insumo$/, "i1");
  await elegir(/^Insumo$/, "");

  expect(campo(/^Unidad$/)).toHaveValue("");
});

it("si la categoría desaparece con la confirmación abierta, el resumen la deja vacía", async () => {
  simularApi({ "GET productos/opciones": opciones, "POST productos/calcular": costos() });
  const { cliente } = renderConProveedores(
    <FormularioProducto ficha={ficha() as never} alGuardar={vi.fn()} alCancelar={vi.fn()} />,
  );
  await tocar("Guardar cambios");
  const dialogo = await screen.findByRole("dialog");
  expect(within(dialogo).getByText("Tortas")).toBeInTheDocument();

  act(() => cliente.setQueryData(["productos", "opciones"], { ...opciones, categorias: [] }));

  await waitFor(() => expect(within(dialogo).queryByText("Tortas")).not.toBeInTheDocument());
});

it("mientras quita una imagen solo esa queda ocupada", async () => {
  simularApi({
    "GET productos/p1": ficha({
      imagenes: [
        { ruta: "a.jpg", url: "http://x/a.jpg" },
        { ruta: "b.jpg", url: "http://x/b.jpg" },
      ],
    }),
    "POST productos/p1/imagenes/quitar": sinResponder,
  });
  renderConProveedores(<FichaProducto id="p1" />);

  const [primera, segunda] = await screen.findAllByRole("button", { name: "Quitar" });
  await userEvent.click(primera);
  await tocar("Sí, quitar imagen");

  await waitFor(() => expect(primera).toHaveAttribute("aria-busy", "true"));
  expect(segunda).toBeEnabled();
});
