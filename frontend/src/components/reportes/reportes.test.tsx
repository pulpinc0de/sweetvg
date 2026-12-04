import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cuerpoEnviado, falla, renderConProveedores, simularApi } from "@/test/utilidades";
import { IndiceDeReportes } from "./IndiceDeReportes";
import { ReporteCampana } from "./ReporteCampana";
import { ReporteCapacidad } from "./ReporteCapacidad";
import { ReporteRentabilidad } from "./ReporteRentabilidad";
import { ReporteStockYCotizaciones } from "./ReporteStockYCotizaciones";
import { ReporteVentas } from "./ReporteVentas";

// Los gráficos no se dibujan en las pruebas; solo se ejercitan los formatos de sus textos.
vi.mock("recharts", () => {
  const Contenedor = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Nada = () => null;
  return {
    ResponsiveContainer: Contenedor,
    BarChart: Contenedor,
    FunnelChart: Contenedor,
    Funnel: Contenedor,
    Bar: Nada,
    CartesianGrid: Nada,
    LabelList: Nada,
    XAxis: Nada,
    YAxis: ({ tickFormatter }: { tickFormatter: (valor: number) => string }) => (
      <span data-testid="eje">{tickFormatter(1000)}</span>
    ),
    Tooltip: ({ formatter }: { formatter?: (valor: number) => unknown[] }) => (
      <span data-testid="globo">{formatter ? String(formatter(5)) : ""}</span>
    ),
  };
});

afterEach(() => vi.unstubAllGlobals());

const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const rechazo = (errores: Record<string, string[]>) => falla(422, { errores });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);
const elegir = async (etiqueta: RegExp, valor: string) => {
  const campo = screen.getByLabelText(etiqueta);
  await waitFor(() => expect(campo).toBeEnabled());
  await userEvent.selectOptions(campo, valor);
};
const direcciones = (llamadas: ReturnType<typeof simularApi>) =>
  llamadas.mock.calls.map(([url]) => String(url)).join(" ");

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

const categorias = { "GET reportes/categorias": [{ id: "c1", nombre: "Tortas" }] };
const cliente = { id: "cl1", nombre: "Ana", apellido: "Paz", telefono: "1", email: null };

it("el índice lleva a cada reporte", () => {
  render(<IndiceDeReportes />);

  expect(screen.getAllByRole("link")).toHaveLength(5);
});

describe("reporte de ventas: casos particulares", () => {
  const ruta = "GET reportes/ventas";
  const reporte = {
    filtros: { desde: "2026-11-01", hasta: "2026-11-30", canal: "Todos", categoria: "Todas", cliente: "Todos" },
    resumen: { cantidad: 1, total: 100, ticketPromedio: 100 },
    porCanal: [{ canal: "Mostrador", etiqueta: "Mostrador", total: 100, cantidad: 1, porcentaje: 100 }],
    agrupacion: "semana",
    evolucion: [{ etiqueta: "S1", total: 100 }],
    masVendidosPorUnidades: [{ descripcion: "Budín", cantidad: 1, monto: 100 }],
    masVendidosPorMonto: [{ descripcion: "Budín", cantidad: 1, monto: 100 }],
    detalle: [],
  };

  it("muestra una sola transacción por semana y deja quitar o cambiar el cliente", async () => {
    simularApi({
      ...categorias,
      [ruta]: reporte,
      "GET clientes": { items: [cliente], total: 1, pagina: 1, limite: 10 },
    });
    renderConProveedores(<ReporteVentas />);

    expect(await screen.findByText(/1 transacción ·/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Evolución por semana" })).toBeInTheDocument();
    expect(screen.getByTestId("eje")).toHaveTextContent("1.000");
    expect(screen.getByTestId("globo")).toHaveTextContent("Recaudado");

    await tocar("Elegir un cliente");
    await tocar("Cancelar");
    await tocar("Elegir un cliente");
    await tocar("Elegir");
    expect(screen.getByText("Ana Paz")).toBeInTheDocument();
    await tocar("Cambiar");
    await tocar("Cancelar");
    await tocar("Quitar");

    expect(screen.queryByText("Ana Paz")).not.toBeInTheDocument();
  });

  it("envía las fechas y la categoría elegidas", async () => {
    const llamadas = simularApi({
      ...categorias,
      [ruta]: { ...reporte, porCanal: [{ ...reporte.porCanal[0], cantidad: 2 }] },
    });
    renderConProveedores(<ReporteVentas />);
    expect(await screen.findByText(/2 transacciones ·/)).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/^Desde/));
    await escribir(/^Desde/, "2026-10-01");
    await userEvent.clear(screen.getByLabelText(/^Hasta/));
    await escribir(/^Hasta/, "2026-10-31");
    await elegir(/^Categoría/, "c1");
    await tocar("Generar reporte");

    await waitFor(() => expect(direcciones(llamadas)).toContain("categoriaId=c1"));
  });

  it("deja reintentar", async () => {
    const llamadas = simularApi({ ...categorias, [ruta]: motivo("Sin ventas.") });
    renderConProveedores(<ReporteVentas />);

    expect(await screen.findByText("Sin ventas.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("reporte de rentabilidad: casos particulares", () => {
  const ruta = "GET reportes/rentabilidad";
  const sinCosto = { ingresos: 100, costo: null, ganancia: null, margen: null };
  const reporte = {
    filtros: { desde: "2026-11-01", hasta: "2026-11-30", canal: "Todos", categoria: "Todas", producto: "Todos" },
    hayVentas: true,
    resumen: { ...sinCosto, ingresosSinCosto: 0 },
    categorias: [{ categoriaId: "c1", nombre: "Tortas", productos: 1, ...sinCosto }],
    totalProductos: sinCosto,
    productos: [
      {
        productoId: "p1",
        nombre: "Budín",
        categoria: "Tortas",
        costoCambio: false,
        presentaciones: [],
        ...sinCosto,
      },
    ],
    tortas: { leyenda: "Tortas.", unidades: 1, ...sinCosto, ingresosSinCosto: 100 },
    senasRetenidas: null,
  };
  const rutas = (respuesta: unknown) => ({
    ...categorias,
    "GET reportes/productos": [
      { id: "p1", nombre: "Budín", categoriaId: "c1" },
      { id: "p2", nombre: "Alfajor", categoriaId: "c2" },
    ],
    [ruta]: respuesta,
  });

  it("filtra por todo y no inventa los costos que faltan", async () => {
    const llamadas = simularApi(rutas(reporte));
    renderConProveedores(<ReporteRentabilidad />);
    expect((await screen.findAllByText("Sin costo registrado")).length).toBeGreaterThan(1);
    expect(screen.getByText(/corresponden a tortas sin estimación/)).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/^Desde/));
    await escribir(/^Desde/, "2026-10-01");
    await userEvent.clear(screen.getByLabelText(/^Hasta/));
    await escribir(/^Hasta/, "2026-10-31");
    await elegir(/^Canal/, "Mostrador");
    await elegir(/^Categoría/, "c1");
    await elegir(/^Producto/, "p1");
    await tocar("Generar reporte");

    await waitFor(() => expect(direcciones(llamadas)).toContain("productoId=p1"));
  });

  it("con filtros rechazados marca los campos; con otro error deja reintentar", async () => {
    simularApi({
      ...rutas(
        rechazo({
          desde: ["Mal desde."],
          hasta: ["Mal hasta."],
          canal: ["Mal canal."],
          categoriaId: ["Mal categoría."],
          productoId: ["Mal producto."],
        }),
      ),
      "GET reportes/productos": motivo("x"),
    });
    const rechazada = renderConProveedores(<ReporteRentabilidad />);
    expect(await screen.findByText("Mal producto.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
    rechazada.unmount();

    const llamadas = simularApi(rutas(motivo("Sin reporte.")));
    renderConProveedores(<ReporteRentabilidad />);
    expect(await screen.findByText("Sin reporte.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("reporte de capacidad: casos particulares", () => {
  const ruta = "GET reportes/pedidos-capacidad";
  const reporte = (cambios: Record<string, unknown> = {}) => ({
    semana: { desde: "2026-11-09", hasta: "2026-11-15", esLaActual: false },
    filtros: {},
    capacidad: {
      nivel: "Excedida",
      porcentaje: 110,
      pedidos: 1,
      capacidadMaxima: 10,
      porcentajeAlerta: 80,
      mensaje: "Semana excedida.",
    },
    pedidos: [],
    totales: { cantidad: 0, montoTotal: 0 },
    ...cambios,
  });

  it("recorre las semanas y filtra", async () => {
    const llamadas = simularApi({
      [ruta]: reporte(),
      "GET clientes": { items: [cliente], total: 1, pagina: 1, limite: 10 },
    });
    renderConProveedores(<ReporteCapacidad />);
    expect(await screen.findByText(/1 pedido comprometido de/)).toBeInTheDocument();
    expect(screen.getByText("Semana del 09/11/2026 al 15/11/2026")).toBeInTheDocument();

    await tocar(/Semana anterior/);
    await waitFor(() => expect(direcciones(llamadas)).toContain("semana=2026-11-02"));
    await tocar(/Semana siguiente/);
    await waitFor(() => expect(direcciones(llamadas)).toContain("semana=2026-11-16"));
    await tocar("Volver a la semana actual");
    await userEvent.click(screen.getByRole("checkbox", { name: "Incluir entregados y cancelados" }));
    await waitFor(() => expect(direcciones(llamadas)).toContain("incluirTerminados=true"));
    await elegir(/^Estado/, "Senado");
    await tocar("Elegir un cliente");
    await tocar("Elegir");
    await waitFor(() => expect(direcciones(llamadas)).toContain("clienteId=cl1"));
    await tocar("Quitar");
  });

  it("muestra el filtro de cliente rechazado, sin capacidad configurada y el error", async () => {
    simularApi({ [ruta]: rechazo({ clienteId: ["Mal cliente."], estado: ["Mal estado."] }) });
    const rechazada = renderConProveedores(<ReporteCapacidad />);
    expect(await screen.findByText("Mal cliente.")).toBeInTheDocument();
    rechazada.unmount();

    const llamadas = simularApi({ [ruta]: motivo("Sin capacidad.") });
    renderConProveedores(<ReporteCapacidad />);
    expect(await screen.findByText("Sin capacidad.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("stock y cotizaciones: casos particulares", () => {
  const stock = {
    hayInsumos: true,
    resumen: { total: 0, normal: 0, critico: 0, agotado: 0 },
    insumos: [],
  };
  const solicitud = {
    id: "s1",
    numero: 7,
    fechaEnvio: "2026-11-13T13:00:00Z",
    proveedor: "Molino",
    insumos: ["Harina", "Azúcar", "Huevo", "Leche"],
    estado: "ErrorEnvio",
    estadoEtiqueta: "Error de envío",
  };
  const detalle = {
    ...solicitud,
    proveedor: { nombre: "Molino", contacto: null, telefono: null },
    emailDestino: "a@b.com",
    items: [],
    urlPdf: null,
  };
  const rutaStock = "GET reportes/stock-insumos";
  const rutaHistorial = "GET reportes/solicitudes-cotizacion";
  const rutaDetalle = "GET reportes/solicitudes-cotizacion/s1";
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET reportes/proveedores": [{ id: "pr1", nombre: "Molino", activo: false }],
    [rutaStock]: stock,
    [rutaHistorial]: { haySolicitudes: true, solicitudes: [solicitud] },
    [rutaDetalle]: detalle,
    ...extra,
  });

  it("filtra el stock y el historial, y muestra una solicitud con error y sin PDF", async () => {
    const llamadas = simularApi(rutas());
    renderConProveedores(<ReporteStockYCotizaciones />);
    expect(await screen.findByText("Ningún insumo coincide con los filtros.")).toBeInTheDocument();
    expect(await screen.findByText(/y 1 más/)).toBeInTheDocument();

    const [estadoStock, estadoHistorial] = screen.getAllByLabelText(/^Estado/);
    const [proveedorStock, proveedorHistorial] = screen.getAllByLabelText(/^Proveedor/);
    await waitFor(() => expect(proveedorStock).toBeEnabled());
    expect(within(proveedorStock).getByText("Molino (dado de baja)")).toBeInTheDocument();
    await userEvent.selectOptions(estadoStock, "Agotado");
    await userEvent.selectOptions(proveedorStock, "pr1");
    await userEvent.selectOptions(estadoHistorial, "ErrorEnvio");
    await userEvent.selectOptions(proveedorHistorial, "pr1");
    await escribir(/^Desde/, "2026-11-01");
    await escribir(/^Hasta/, "2026-11-30");
    await tocar("Filtrar");
    await waitFor(() => expect(direcciones(llamadas)).toContain("hasta=2026-11-30"));

    await tocar("Ver el detalle de la solicitud N° 7");
    expect(await screen.findByText("El PDF de esta solicitud no está disponible.")).toBeInTheDocument();
    await tocar("Cerrar");
  });

  it("distingue sin coincidencias y deja reintentar cada parte", async () => {
    simularApi(rutas({ [rutaHistorial]: { haySolicitudes: true, solicitudes: [] } }));
    const vacia = renderConProveedores(<ReporteStockYCotizaciones />);
    expect(await screen.findByText("Ninguna solicitud coincide con los filtros.")).toBeInTheDocument();
    vacia.unmount();

    const llamadas = simularApi(rutas({ [rutaStock]: motivo("Sin stock.") }));
    const sinStock = renderConProveedores(<ReporteStockYCotizaciones />);
    expect(await screen.findByText("Sin stock.")).toBeInTheDocument();
    await reintentar(llamadas);
    sinStock.unmount();

    const historial = simularApi(rutas({ [rutaHistorial]: motivo("Sin historial.") }));
    const sinHistorial = renderConProveedores(<ReporteStockYCotizaciones />);
    expect(await screen.findByText("Sin historial.")).toBeInTheDocument();
    await reintentar(historial);
    sinHistorial.unmount();

    const conDetalle = simularApi(rutas({ [rutaDetalle]: motivo("Sin detalle.") }));
    renderConProveedores(<ReporteStockYCotizaciones />);
    await tocar("Ver el detalle de la solicitud N° 7");
    expect(await screen.findByText("Sin detalle.")).toBeInTheDocument();
    await reintentar(conDetalle);
  });

  it("marca los filtros rechazados de las dos partes", async () => {
    const errores = rechazo({
      estado: ["Mal estado."],
      proveedorId: ["Mal proveedor."],
      desde: ["Mal desde."],
      hasta: ["Mal hasta."],
    });
    simularApi(rutas({ [rutaStock]: errores, [rutaHistorial]: errores, "GET reportes/proveedores": motivo("x") }));
    renderConProveedores(<ReporteStockYCotizaciones />);

    expect(await screen.findByText("Mal hasta.")).toBeInTheDocument();
  });
});

describe("reporte de la campaña: casos particulares", () => {
  const ruta = "GET reportes/campana-reactivacion";
  const efectividad = {
    contactados: 0,
    reactivados: 0,
    noRespondieron: 0,
    enSeguimiento: 0,
    tasaReactivacion: null,
    ventasAtribuidas: 0,
    usaronCupon: 0,
    ventasConCupon: 0,
    descuentoOtorgado: 0,
  };
  const porcentaje = {
    porcentaje: 20,
    papel: null,
    contactados: 0,
    usaronCupon: 0,
    tasaUso: null,
    ventasConCupon: 0,
    descuentoOtorgado: 0,
    ganancia: 0,
    costoIncompleto: true,
    gananciaPorContactado: null,
  };
  const contacto = {
    cliente: "Ana",
    segmentoEtiqueta: "Ocasional",
    fechaContacto: "2026-11-14T15:00:00Z",
    estado: "Otro",
    estadoEtiqueta: "Otro",
    fechaReactivacion: null,
    montoReactivacion: null,
    cupon: null,
  };
  const grupo = {
    segmento: "Ocasional",
    etiqueta: "Ocasional",
    porcentajes: [porcentaje],
    recomendacion: { mensaje: "Conviene el 20%.", porcentaje: 20, cambiaElPrincipal: true },
    aviso: null,
  };
  const reporte = (cambios: Record<string, unknown> = {}) => ({
    filtros: { desde: "2026-11-01", hasta: "2026-11-30", ejecucion: "Todas" },
    hayEjecuciones: true,
    ejecuciones: [{ id: "e1", fechaEjecucion: "2026-11-14T15:00:00Z", umbralAplicadoDias: 60 }],
    diasSeguimiento: 30,
    resumen: efectividad,
    porSegmento: [],
    cupones: [grupo],
    minimoParaRecomendar: 10,
    contactos: [
      contacto,
      {
        ...contacto,
        cliente: "Beto",
        cupon: { codigo: "ABCD2345", porcentaje: 10, numeroVenta: 5, descuento: null },
      },
    ],
    ...cambios,
  });

  it("filtra y muestra lo que falta sin inventarlo", async () => {
    const llamadas = simularApi({ [ruta]: reporte() });
    renderConProveedores(<ReporteCampana />);
    expect(await screen.findByText(/Usado en la venta N° 5/)).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(1);

    await userEvent.clear(screen.getByLabelText(/^Desde/));
    await escribir(/^Desde/, "2026-10-01");
    await userEvent.clear(screen.getByLabelText(/^Hasta/));
    await escribir(/^Hasta/, "2026-12-31");
    await tocar("Generar reporte");
    await waitFor(() => expect(direcciones(llamadas)).toContain("hasta=2026-12-31"));
    await elegir(/^Ejecución/, "e1");
    await tocar("Generar reporte");
    await waitFor(() => expect(direcciones(llamadas)).toContain("ejecucionId=e1"));
  });

  it("avisa si no hubo a quién escribir", async () => {
    simularApi({ [ruta]: reporte({ contactos: [], cupones: [] }) });
    renderConProveedores(<ReporteCampana />);

    expect(await screen.findByText(/ningún cliente cumplía las condiciones/)).toBeInTheDocument();
  });

  it("usa el porcentaje recomendado, avisando antes el rechazo", async () => {
    const usar = "POST campana-reactivacion/usar-recomendado";
    let intentos = 0;
    const llamadas = simularApi({
      [ruta]: reporte(),
      [usar]: () => (intentos++ ? {} : motivo("No se pudo cambiar.")),
    });
    renderConProveedores(<ReporteCampana />);
    await tocar("Usar el 20% como principal");
    await tocar("Volver");
    await tocar("Usar el 20% como principal");
    await tocar("Sí, usarlo como principal");
    expect(await screen.findByText("No se pudo cambiar.")).toBeInTheDocument();
    await tocar("Usar el 20% como principal");
    await tocar("Sí, usarlo como principal");

    expect(await screen.findByText(/^Listo: desde la próxima ejecución/)).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, usar)).toEqual({ segmento: "Ocasional", porcentaje: 20 });
  });

  it("con filtros rechazados marca los campos; con otro error deja reintentar", async () => {
    simularApi({
      [ruta]: rechazo({ desde: ["Mal desde."], hasta: ["Mal hasta."], ejecucionId: ["Mal ejecución."] }),
    });
    const rechazada = renderConProveedores(<ReporteCampana />);
    expect(await screen.findByText("Mal ejecución.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
    rechazada.unmount();

    const llamadas = simularApi({ [ruta]: motivo("Sin reporte.") });
    renderConProveedores(<ReporteCampana />);
    expect(await screen.findByText("Sin reporte.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});
