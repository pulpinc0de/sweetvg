import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HistoricoPrecios } from "@/components/historico/HistoricoPrecios";
import { cuerpoEnviado, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { CotizacionProveedor, CotizacionProveedorPorRuta } from "./CotizacionProveedor";
import { DetalleRonda, DetalleRondaPorRuta } from "./DetalleRonda";
import { ListadoRondas } from "./ListadoRondas";

let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "r1", token: "abc" }),
  useSearchParams: () => parametros,
}));

// El gráfico es de una biblioteca y en jsdom no tiene tamaño: se reemplaza por los formatos que usa.
vi.mock("recharts", () => {
  const Contenedor = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Contenedor,
    LineChart: Contenedor,
    CartesianGrid: () => null,
    XAxis: () => null,
    YAxis: ({ tickFormatter }: { tickFormatter: (v: number) => string }) => <p>{tickFormatter(5)}</p>,
    Tooltip: ({ formatter }: { formatter: (v: string) => string }) => <p>{formatter("7")}</p>,
    Legend: () => null,
    Line: () => null,
  };
});

const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));

beforeEach(() => {
  parametros = new URLSearchParams();
});
afterEach(() => vi.unstubAllGlobals());

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

describe("cotización que carga el proveedor", () => {
  const item = (cambios: Record<string, unknown> = {}) => ({
    detalleId: "d1",
    insumo: "Harina",
    unidad: "kg",
    cantidadSolicitada: 5,
    noLoTengo: false,
    precioUnitario: null,
    cantidadOfrecida: null,
    ...cambios,
  });
  const cotizacion = (cambios: Record<string, unknown> = {}) => ({
    numeroSdc: 4,
    proveedor: "El Molino",
    abierta: true,
    fechaVencimiento: "2026-12-05T12:00:00Z",
    fechaRespuesta: null,
    motivoCerrada: null,
    items: [item(), item({ detalleId: "d2", insumo: "Sal" })],
    ...cambios,
  });
  const leer = "GET cotizacion-proveedor/abc";
  const enviar = "PUT cotizacion-proveedor/abc";

  it("envía precios y lo que no tiene, y deja corregir", async () => {
    const llamadas = simularApi({ [leer]: cotizacion(), [enviar]: cotizacion() });
    renderConProveedores(<CotizacionProveedorPorRuta />);

    await userEvent.type(await screen.findByLabelText("Precio por kg de Harina"), "100,5");
    await userEvent.type(screen.getByLabelText("Cuánto podés entregar de Harina (kg)"), "5");
    await userEvent.click(screen.getAllByLabelText("No lo tengo")[1]);
    await tocar("Enviar la cotización");

    expect(await screen.findByText("¡Gracias! Guardamos tu cotización.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, enviar)).toEqual({
      items: [
        { detalleId: "d1", precioUnitario: 100.5, cantidadOfrecida: 5 },
        { detalleId: "d2", noLoTengo: true },
      ],
    });
    await userEvent.type(screen.getByLabelText("Precio por kg de Harina"), "0");
    expect(screen.queryByText("¡Gracias! Guardamos tu cotización.")).not.toBeInTheDocument();
  });

  it("marca los datos que el servidor rechaza", async () => {
    simularApi({
      [leer]: cotizacion({
        fechaRespuesta: "2026-12-01T12:00:00Z",
        items: [item({ precioUnitario: 10.5, cantidadOfrecida: 2 })],
      }),
      [enviar]: falla(422, { errores: { "items.0.precioUnitario": ["Revisá el precio."] } }),
    });
    renderConProveedores(<CotizacionProveedor token="abc" />);
    expect(await screen.findByText(/volvé a guardarla/)).toBeInTheDocument();
    expect(screen.getByLabelText("Precio por kg de Harina")).toHaveValue("10,5");

    await tocar("Guardar los cambios");

    expect(await screen.findByText("Revisá el precio.")).toBeInTheDocument();
    expect(screen.getByText("Revisá los datos marcados.")).toBeInTheDocument();
  });

  it("cerrada solo muestra lo cotizado", async () => {
    simularApi({
      [leer]: cotizacion({
        abierta: false,
        fechaRespuesta: "2026-12-01T12:00:00Z",
        motivoCerrada: "El plazo venció.",
        items: [item({ precioUnitario: 10, cantidadOfrecida: 2 })],
      }),
    });
    renderConProveedores(<CotizacionProveedor token="abc" />);

    expect(await screen.findByText("El plazo venció.")).toBeInTheDocument();
    expect(screen.getByText(/Cotizaste/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    [404, 0],
    [500, 1],
  ])("ante un error %i", async (estado, reintentos) => {
    const llamadas = simularApi({ [leer]: falla(estado, { erroresGenerales: ["No se pudo."] }) });
    renderConProveedores(<CotizacionProveedor token="abc" />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("listado de cotizaciones", () => {
  const ronda = (cambios: Record<string, unknown> = {}) => ({
    id: "r1",
    numero: 1,
    fechaCreacion: "2026-12-01T12:00:00Z",
    insumos: ["Harina", "Sal"],
    respondieron: 1,
    proveedores: 2,
    estado: "Abierta",
    estadoEtiqueta: "Abierta",
    ...cambios,
  });

  it("lista y pagina", async () => {
    const llamadas = simularApi({
      "GET cotizaciones/rondas": { items: [ronda()], total: 40, limite: 0 },
    });
    renderConProveedores(<ListadoRondas />);

    expect(await screen.findByRole("link", { name: "N° 1" })).toBeInTheDocument();
    await tocar("Siguiente");
    await waitFor(() => expect(String(llamadas.mock.calls.at(-1)?.[0])).toContain("pagina=2"));
  });

  it("cubre carga, vacío y error", async () => {
    simularApi({ "GET cotizaciones/rondas": sinResponder });
    const cargando = renderConProveedores(<ListadoRondas />);
    expect(screen.getByText("Buscando cotizaciones…")).toBeInTheDocument();
    cargando.unmount();

    simularApi({ "GET cotizaciones/rondas": { items: [], total: 0, limite: 15 } });
    const vacio = renderConProveedores(<ListadoRondas />);
    expect(await screen.findByText(/Todavía no se pidió/)).toBeInTheDocument();
    vacio.unmount();

    const llamadas = simularApi({ "GET cotizaciones/rondas": motivo("Sin rondas.") });
    renderConProveedores(<ListadoRondas />);
    expect(await screen.findByText("Sin rondas.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("detalle de una cotización", () => {
  const oferta = (cambios: Record<string, unknown> = {}) => ({
    solicitudId: "s1",
    proveedor: "El Molino",
    respondio: true,
    precioUnitario: 100,
    cantidadOfrecida: 5,
    calificacion: 4,
    cantidadEncargada: 5,
    ...cambios,
  });
  const solicitud = (cambios: Record<string, unknown> = {}) => ({
    id: "s1",
    numeroSdc: 4,
    proveedor: "El Molino",
    estado: "Respondida",
    estadoEtiqueta: "Respondida",
    emailDestino: "a@b.com",
    fechaRespuesta: "2026-12-02T12:00:00Z",
    fechaVencimiento: null,
    fechaEncargo: "2026-12-03T12:00:00Z",
    totalEncargado: 500,
    calificacion: null,
    puedeReenviarEnlace: false,
    puedeCalificar: true,
    ...cambios,
  });
  const ronda = (cambios: Record<string, unknown> = {}) => ({
    id: "r1",
    numero: 1,
    estado: "Cerrada",
    estadoEtiqueta: "Cerrada",
    fechaCreacion: "2026-12-01T12:00:00Z",
    fechaCierre: "2026-12-02T12:00:00Z",
    respondieron: 1,
    proveedores: 3,
    avisos: [],
    acciones: { cerrar: false, encargar: false },
    insumos: [],
    solicitudes: [solicitud()],
    ...cambios,
  });
  const leer = "GET cotizaciones/rondas/r1";

  it("compara las ofertas y dice lo que falta", async () => {
    simularApi({
      [leer]: ronda({
        insumos: [
          {
            insumoId: "i1",
            nombre: "Harina",
            unidad: "kg",
            cantidadSolicitada: 10,
            faltante: 5,
            ofertas: [
              oferta(),
              oferta({
                solicitudId: "s2",
                respondio: false,
                precioUnitario: null,
                calificacion: null,
                cantidadEncargada: null,
              }),
              oferta({ solicitudId: "s3", precioUnitario: null, cantidadEncargada: 0 }),
            ],
          },
          { insumoId: "i2", nombre: "Sal", unidad: "kg", cantidadSolicitada: 2, faltante: 2, ofertas: [] },
        ],
        solicitudes: [
          solicitud({ calificacion: { despacho: 5, precio: 4, calidad: 3 } }),
          solicitud({
            id: "s2",
            estado: "Vencida",
            fechaRespuesta: null,
            fechaVencimiento: "2026-12-04T12:00:00Z",
            fechaEncargo: null,
            puedeCalificar: false,
          }),
          solicitud({
            id: "s3",
            estado: "Enviada",
            fechaRespuesta: null,
            totalEncargado: null,
            puedeCalificar: false,
          }),
        ],
      }),
    });
    renderConProveedores(<DetalleRondaPorRuta />);

    expect(await screen.findByText("Sin respuesta")).toBeInTheDocument();
    expect(screen.getByText("No lo tiene")).toBeInTheDocument();
    expect(screen.getByText(/Nadie lo cotizó/)).toBeInTheDocument();
    expect(screen.getByText(/Entre todos no alcanzan/)).toBeInTheDocument();
    expect(screen.getByText(/Puede responder hasta/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar la calificación" })).toBeInTheDocument();
  });

  it.each([
    ["Cerrar ahora", "Sí, cerrar", "POST cotizaciones/rondas/r1/cerrar"],
    ["Encargar", "Sí, encargar", "POST cotizaciones/rondas/r1/encargar"],
  ])("%s pide confirmación, muestra el rechazo y se aplica", async (abrir, confirmar, ruta) => {
    let intentos = 0;
    simularApi({
      [leer]: ronda({
        estado: "Abierta",
        fechaCierre: null,
        acciones: { cerrar: abrir === "Cerrar ahora", encargar: abrir === "Encargar" },
        solicitudes: [solicitud(), solicitud({ id: "s2", totalEncargado: null })],
      }),
      [ruta]: () => (intentos++ ? ronda() : motivo("No se pudo.")),
    });
    renderConProveedores(<DetalleRonda id="r1" />);

    await tocar(abrir);
    await tocar("Volver");
    await tocar(abrir);
    await tocar(confirmar);
    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    await tocar(confirmar);

    await waitFor(() => expect(screen.queryByRole("button", { name: confirmar })).not.toBeInTheDocument());
  });

  it("reenvía el enlace", async () => {
    const llamadas = simularApi({
      [leer]: ronda({ solicitudes: [solicitud({ puedeReenviarEnlace: true, puedeCalificar: false })] }),
      "POST cotizaciones/solicitudes/s1/reenviar-enlace": ronda(),
    });
    renderConProveedores(<DetalleRonda id="r1" />);

    await tocar("Reenviar el enlace");
    await tocar("Volver");
    await tocar("Reenviar el enlace");
    await tocar("Sí, reenviar");

    await waitFor(() =>
      expect(cuerpoEnviado(llamadas, "POST cotizaciones/solicitudes/s1/reenviar-enlace")).toEqual({}),
    );
  });

  it("califica un encargo y marca lo que falte", async () => {
    const ruta = "POST cotizaciones/solicitudes/s1/calificar";
    let intentos = 0;
    const llamadas = simularApi({
      [leer]: ronda(),
      [ruta]: () =>
        intentos++
          ? ronda()
          : falla(422, { errores: { precio: ["Puntuá el precio."] }, erroresGenerales: ["Falta algo."] }),
    });
    renderConProveedores(<DetalleRonda id="r1" />);

    await tocar("Calificar el encargo");
    await tocar("Volver");
    await tocar("Calificar el encargo");
    await userEvent.click(screen.getAllByRole("radio")[4]);
    await tocar("Guardar calificación");
    expect(await screen.findByText("Puntuá el precio.")).toBeInTheDocument();
    expect(screen.getByText("Falta algo.")).toBeInTheDocument();
    await tocar("Guardar calificación");

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Guardar calificación" })).not.toBeInTheDocument(),
    );
    expect(cuerpoEnviado(llamadas, ruta)).toEqual({ despacho: 5, precio: null, calidad: null });
  });

  it.each([
    [404, 0],
    [500, 1],
  ])("ante un error %i", async (estado, reintentos) => {
    const llamadas = simularApi({ [leer]: falla(estado, { erroresGenerales: ["No se pudo."] }) });
    renderConProveedores(<DetalleRonda id="r1" />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("histórico de precios: casos particulares", () => {
  const periodo = { desde: "2026-01-01", hasta: "2026-12-01" };
  const insumo = (cambios: Record<string, unknown> = {}) => ({
    insumo: { id: "i1", nombre: "Harina", unidad: "kg" },
    periodo,
    hayRegistros: true,
    huboCambios: true,
    vigente: { precioUnitario: 120 },
    variacion: { inicial: 150, final: 120, diferencia: -30, porcentaje: null },
    registros: [120, 150].map((precioUnitario, i) => ({
      precioUnitario,
      fechaDesde: `2026-0${6 - i}-01T12:00:00Z`,
      fechaHasta: i ? "2026-06-01T12:00:00Z" : null,
      origenEtiqueta: "Compra",
      usuario: "Vanesa",
    })),
    ...cambios,
  });

  it("muestra el histórico de un insumo con una baja y su gráfico", async () => {
    parametros = new URLSearchParams("insumo=i1");
    simularApi({ "GET historico-precios/insumos/i1": insumo() });
    renderConProveedores(<HistoricoPrecios />);

    expect(await screen.findByText("Harina (por kg)")).toBeInTheDocument();
    expect(screen.getByText("Evolución")).toBeInTheDocument();
  });

  it("sin cambios ni precio vigente lo dice", async () => {
    parametros = new URLSearchParams("insumo=i1");
    simularApi({
      "GET historico-precios/insumos/i1": insumo({
        vigente: null,
        huboCambios: false,
        variacion: null,
        registros: [],
      }),
    });
    renderConProveedores(<HistoricoPrecios />);

    expect(await screen.findByText("Sin cambios en el período.")).toBeInTheDocument();
    expect(screen.queryByText("Evolución")).not.toBeInTheDocument();
  });

  it("de una presentación sin costo o sin registros", async () => {
    parametros = new URLSearchParams("presentacion=m1");
    const base = {
      presentacion: { id: "m1", nombre: "Torta — Entera" },
      periodo,
      hayRegistros: true,
      huboCambios: true,
      vigente: { precioVenta: 900, costoTotal: null },
      variacionPrecio: null,
      variacionCosto: null,
      registros: [
        {
          costoTotal: null,
          precioVenta: 900,
          margen: null,
          fechaDesde: "2026-01-01T12:00:00Z",
          fechaHasta: null,
          motivoEtiqueta: "Alta",
          usuario: "Sistema",
        },
      ],
    };
    simularApi({ "GET historico-precios/presentaciones/m1": base });
    const vista = renderConProveedores(<HistoricoPrecios />);
    expect(await screen.findByText(/costo sin calcular/)).toBeInTheDocument();
    vista.unmount();

    simularApi({
      "GET historico-precios/presentaciones/m1": { ...base, hayRegistros: false },
    });
    renderConProveedores(<HistoricoPrecios />);
    expect(await screen.findByText("Para Torta — Entera.")).toBeInTheDocument();
  });

  it("marca las fechas que rechaza el servidor", async () => {
    parametros = new URLSearchParams("insumo=i1");
    simularApi({
      "GET historico-precios/insumos/i1": falla(422, {
        errores: { desde: ["Desde posterior."], hasta: ["Hasta anterior."] },
      }),
    });
    renderConProveedores(<HistoricoPrecios />);

    await userEvent.type(screen.getByLabelText("Desde"), "2026-12-01");
    await userEvent.type(screen.getByLabelText("Hasta"), "2026-01-01");
    await tocar("Ver el período");

    expect(await screen.findByText("Desde posterior.")).toBeInTheDocument();
    expect(screen.getByText("Hasta anterior.")).toBeInTheDocument();
  });

  it("muestra otros errores y permite reintentar", async () => {
    parametros = new URLSearchParams("insumo=i1");
    const llamadas = simularApi({ "GET historico-precios/insumos/i1": motivo("Sin precios.") });
    renderConProveedores(<HistoricoPrecios />);

    expect(await screen.findByText("Sin precios.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("busca insumos y productos, elige y vuelve a elegir", async () => {
    const presentaciones = [
      { id: "m1", nombre: "Entera", activo: true },
      { id: "m2", nombre: "Porción", activo: false },
    ];
    simularApi({
      "GET historico-precios/productos": [
        { id: "p1", nombre: "Torta", activo: true, presentaciones },
        { id: "p2", nombre: "Budín", activo: false, presentaciones: [presentaciones[0]] },
      ],
      "GET historico-precios/insumos": [{ id: "i1", nombre: "Harina", unidad: "kg", activo: true }],
      "GET historico-precios/insumos/i1": insumo(),
      "GET historico-precios/presentaciones/m1": sinResponder,
      "GET historico-precios/presentaciones/m2": sinResponder,
    });
    renderConProveedores(<HistoricoPrecios />);
    const buscar = async () => {
      await userEvent.type(screen.getByLabelText(/^Nombre del/), "a");
      await tocar("Buscar");
    };

    await buscar();
    await tocar("Torta");
    await userEvent.selectOptions(screen.getByLabelText("Presentación de Torta"), "");
    await userEvent.selectOptions(screen.getByLabelText("Presentación de Torta"), "m2");
    expect(await screen.findByText("Buscando los precios…")).toBeInTheDocument();
    await tocar("Elegir otro producto");
    await tocar("Budín · inactivo");
    expect(screen.getByLabelText("Presentación de Budín")).toHaveValue("m1");

    await userEvent.click(screen.getByLabelText("Un insumo"));
    await buscar();
    await tocar("Harina (kg)");
    expect(await screen.findByText("Harina (por kg)")).toBeInTheDocument();
  });

  it("avisa si la búsqueda falla o no encuentra nada", async () => {
    simularApi({ "GET historico-precios/productos": motivo("No pude buscar.") });
    const vista = renderConProveedores(<HistoricoPrecios />);
    await userEvent.type(screen.getByLabelText("Nombre del producto"), "a");
    await tocar("Buscar");
    expect(await screen.findByText("No pude buscar.")).toBeInTheDocument();
    vista.unmount();

    simularApi({ "GET historico-precios/productos": [] });
    renderConProveedores(<HistoricoPrecios />);
    await userEvent.type(screen.getByLabelText("Nombre del producto"), "a");
    await tocar("Buscar");
    expect(await screen.findByText("No se encontraron resultados.")).toBeInTheDocument();
  });
});

it("de una presentación sin precio vigente, con una baja en porcentaje", async () => {
  parametros = new URLSearchParams("presentacion=m1");
  simularApi({
    "GET historico-precios/presentaciones/m1": {
      presentacion: { id: "m1", nombre: "Torta — Entera" },
      periodo: { desde: "2026-01-01", hasta: "2026-12-01" },
      hayRegistros: true,
      huboCambios: true,
      vigente: null,
      variacionPrecio: { inicial: 100, final: 80, diferencia: -20, porcentaje: -20 },
      variacionCosto: null,
      registros: [],
    },
  });
  renderConProveedores(<HistoricoPrecios />);

  expect(await screen.findByText(/-20 %/)).toBeInTheDocument();
  expect(screen.queryByText(/Vigente hoy/)).not.toBeInTheDocument();
});
