import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aDatosDeCobro, aNumero } from "@/components/pedidos-presenciales/CamposDeCobro";
import { cuerpoEnviado, elegirFecha, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { BuscarCobrosDePedidos } from "./BuscarCobrosDePedidos";
import { BuscarVentas } from "./BuscarVentas";
import { CierreDeCaja } from "./CierreDeCaja";
import { ComprobanteDeVenta } from "./ComprobanteDeVenta";
import { DetalleDeVenta, DetalleDeVentaPorRuta } from "./DetalleDeVenta";
import { PuntoDeVenta } from "./PuntoDeVenta";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "v1" }),
}));

afterEach(() => vi.unstubAllGlobals());

const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);
const pagina = (items: unknown[], total = items.length, limite = 15) => ({ items, total, pagina: 1, limite });
const ultimoPedido = (llamadas: ReturnType<typeof simularApi>) => String(llamadas.mock.calls.at(-1)?.[0]);

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

const comprobante = (cambios: Record<string, unknown> = {}) => ({
  id: "v1",
  numeroVenta: 7,
  fechaHora: "2026-12-01T15:00:00.000Z",
  estado: "Activa",
  canalOrigen: "Presencial",
  cliente: null,
  atendidoPor: null,
  fechaHoraRetiro: null,
  fechaHoraRetiroEfectivo: null,
  lineas: [
    {
      modalidadId: "m1",
      producto: "Rogel",
      presentacion: "Porción",
      cantidad: 1,
      precioUnitario: 100,
      subtotal: 100,
    },
  ],
  subtotal: 100,
  porcentajeDescuento: null,
  montoDescuento: 0,
  motivoDescuento: null,
  autorizoDescuento: null,
  cupon: null,
  total: 100,
  pago: null,
  anulable: false,
  motivoNoAnulable: null,
  retirable: false,
  ...cambios,
});
const cupon = { codigo: "K7Q2", porcentaje: 10, vale: "Tortas", monto: 10 };

describe("lo que se escribe como dinero", () => {
  it("entiende puntos de miles, comas y el signo pesos", () => {
    expect(aNumero("$ 1.500")).toBe(1500);
    expect(aNumero("1.500,5")).toBe(1500.5);
    expect(aNumero("10.5")).toBe(10.5);
    expect(aNumero("")).toBeUndefined();
    expect(aNumero("abc")).toBeUndefined();
  });

  it("envía el vuelto solo en efectivo y la operación solo si se anota", () => {
    expect(aDatosDeCobro({ medioPago: "QR", montoRecibido: "", comprobante: " 99 " })).toEqual({
      medioPago: "QR",
      comprobante: "99",
    });
    expect(aDatosDeCobro({ medioPago: "QR", montoRecibido: "", comprobante: "" })).toEqual({
      medioPago: "QR",
    });
  });
});

describe("punto de venta", () => {
  const catalogo = {
    productos: [
      {
        id: "p1",
        nombre: "Rogel",
        categoria: { id: "c1", nombre: "Tortas" },
        unidadBase: "porción",
        unidadesDisponibles: 10,
        presentaciones: [{ id: "m1", nombre: "Porción", precio: 100, maximo: 10 }],
      },
      {
        id: "p2",
        nombre: "Alfajor",
        categoria: { id: "c2", nombre: "Dulces" },
        unidadBase: "unidad",
        unidadesDisponibles: 0,
        presentaciones: [{ id: "m2", nombre: "Unidad", precio: 50, maximo: 0 }],
      },
    ],
  };
  const calculo = (cambios: Record<string, unknown> = {}) => ({
    lineas: [
      { modalidadId: "m1", producto: "Rogel", presentacion: "Porción", cantidad: 1, subtotal: 100 },
    ],
    subtotal: 100,
    porcentajeDescuento: null,
    montoDescuento: 0,
    cupon: null,
    total: 100,
    cliente: null,
    montoRecibido: null,
    vuelto: null,
    montoFaltante: null,
    ...cambios,
  });
  const calcular = "POST punto-venta/ventas/calcular";
  const registrar = "POST punto-venta/ventas";
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET punto-venta/productos": catalogo,
    [calcular]: calculo(),
    [registrar]: comprobante(),
    ...extra,
  });
  const agregarRogel = async () => tocar(/^Agregar Rogel/);
  const finalizar = async () => {
    await waitFor(() => expect(boton("Finalizar venta")).toBeEnabled());
    await userEvent.click(boton("Finalizar venta"));
  };

  it("cubre carga, vacío y error del catálogo", async () => {
    simularApi({ "GET punto-venta/productos": sinResponder });
    const cargando = renderConProveedores(<PuntoDeVenta />);
    expect(screen.getByText("Cargando los productos…")).toBeInTheDocument();
    cargando.unmount();

    simularApi({ "GET punto-venta/productos": { productos: [] } });
    const vacio = renderConProveedores(<PuntoDeVenta />);
    expect(await screen.findByText(/No hay productos de vidriera/)).toBeInTheDocument();
    vacio.unmount();

    const llamadas = simularApi({ "GET punto-venta/productos": motivo("Sin catálogo.") });
    renderConProveedores(<PuntoDeVenta />);
    expect(await screen.findByText("Sin catálogo.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("busca y filtra los productos y muestra los agotados", async () => {
    simularApi(rutas());
    renderConProveedores(<PuntoDeVenta />);

    expect(await screen.findByText("Sin stock")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Categoría"), "c1");
    expect(screen.queryByText("Alfajor")).not.toBeInTheDocument();
    await escribir(/^Buscar producto/, "zzz");
    expect(screen.getByText("No hay productos con ese nombre")).toBeInTheDocument();
  });

  it("cambia las cantidades y quita líneas", async () => {
    simularApi(rutas({ [calcular]: sinResponder }));
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();
    await agregarRogel();
    const cantidad = screen.getByLabelText("Cantidad de Rogel (Porción)");
    expect(cantidad).toHaveValue(2);

    await userEvent.click(boton("Quitar una unidad de Rogel"));
    expect(cantidad).toHaveValue(1);
    await userEvent.click(boton("Agregar una unidad de Rogel"));
    expect(cantidad).toHaveValue(2);
    await userEvent.clear(cantidad);
    expect(cantidad).toHaveValue(null);
    expect(await screen.findByText("Calculando…")).toBeInTheDocument();
    await userEvent.click(boton("Quitar"));

    expect(screen.getByText("Agregá productos desde la lista.")).toBeInTheDocument();
  });

  it("con descuento y efectivo muestra el vuelto, confirma y empieza otra venta", async () => {
    const llamadas = simularApi(
      rutas({
        [calcular]: calculo({
          porcentajeDescuento: 10,
          montoDescuento: 10,
          total: 90,
          montoRecibido: 100,
          vuelto: 10,
        }),
      }),
    );
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();
    await userEvent.click(screen.getByLabelText("Aplicar un descuento sobre el total"));
    await escribir(/^Porcentaje/, "x");
    expect(screen.getByText("Revisá el porcentaje.")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/^Porcentaje/));
    await escribir(/^Porcentaje/, "10");
    await escribir(/^Motivo/, "Frecuente");
    await userEvent.click(screen.getByLabelText("Efectivo"));
    await escribir(/^Dinero recibido/, "100");
    await finalizar();
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("Descuento 10% (Frecuente)")).toBeInTheDocument();
    expect(within(dialogo).getByText("Consumidor final")).toBeInTheDocument();
    expect(within(dialogo).getByText("Vuelto")).toBeInTheDocument();
    await tocar("Volver");
    await finalizar();
    await tocar("Confirmar venta");

    expect(await screen.findByText(/La venta quedó registrada/)).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, registrar)).toMatchObject({
      porcentajeDescuento: 10,
      motivoDescuento: "Frecuente",
      totalInformado: 90,
      cobro: { medioPago: "Efectivo", montoRecibido: 100 },
    });
    await tocar("Nueva venta");
    expect(await screen.findByText("Agregá productos desde la lista.")).toBeInTheDocument();
  });

  it("avisa cuánto falta y no inventa el vuelto", async () => {
    simularApi(rutas({ [calcular]: calculo({ montoRecibido: 50, montoFaltante: 50 }) }));
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();
    await userEvent.click(screen.getByLabelText("Efectivo"));
    await escribir(/^Dinero recibido/, "50");

    expect(await screen.findByText(/para cubrir el total/)).toBeInTheDocument();
    expect(screen.queryByText("Vuelto")).not.toBeInTheDocument();
  });

  it("con cupón y descuento sin motivo muestra la línea del cupón", async () => {
    const llamadas = simularApi(
      rutas({ [calcular]: calculo({ cupon, total: 90, cliente: { nombre: "Ana Paz" } }) }),
    );
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();
    const descuento = screen.getByLabelText("Aplicar un descuento sobre el total");
    const conCupon = screen.getByLabelText("El cliente trae un cupón de la campaña");
    await userEvent.click(descuento);
    await userEvent.click(descuento);
    await userEvent.click(descuento);
    await userEvent.click(conCupon);
    expect(descuento).not.toBeChecked();
    await userEvent.click(descuento);
    expect(conCupon).not.toBeChecked();
    await userEvent.click(conCupon);
    await userEvent.click(screen.getByLabelText("Transferencia"));
    await escribir(/^Código del cupón/, "k7q2");
    await finalizar();

    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("Cupón K7Q2 (10% en Tortas)")).toBeInTheDocument();
    expect(within(dialogo).getByText("Ana Paz")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, calcular)).toMatchObject({ codigoCupon: "K7Q2" });
    await userEvent.click(conCupon);
    expect(conCupon).not.toBeChecked();
  });

  it("muestra junto a cada dato lo que rechaza el servidor y el resto aparte", async () => {
    simularApi(
      rutas({
        [calcular]: falla(422, {
          errores: {
            "items.0.cantidad": ["No hay tanto stock."],
            codigoCupon: ["El cupón venció."],
            "cobro.medioPago": ["Elegí otro medio."],
            otro: ["Algo más."],
          },
          erroresGenerales: ["Revisá la venta."],
        }),
      }),
    );
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();
    await userEvent.click(screen.getByLabelText("El cliente trae un cupón de la campaña"));
    await escribir(/^Código del cupón/, "X");

    expect(await screen.findByText("No hay tanto stock.")).toBeInTheDocument();
    expect(screen.getByText("El cupón venció.")).toBeInTheDocument();
    expect(screen.getByText("Elegí otro medio.")).toBeInTheDocument();
    expect(screen.getByText("Algo más.")).toBeInTheDocument();
    expect(screen.getByText("Revisá la venta.")).toBeInTheDocument();
    expect(screen.getByLabelText("Cantidad de Rogel (Porción)")).toHaveAttribute("aria-invalid", "true");
  });

  it("si no se puede registrar, lo muestra y deja corregir", async () => {
    simularApi(rutas({ [registrar]: falla(422, { errores: { clienteId: ["Está dado de baja."] } }) }));
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();
    await userEvent.click(screen.getByLabelText("QR"));
    await finalizar();
    await tocar("Confirmar venta");

    expect(await screen.findByText("Está dado de baja.")).toBeInTheDocument();
    await agregarRogel();
    expect(screen.queryByText("Está dado de baja.")).not.toBeInTheDocument();
  });

  it("asocia, cambia y quita al cliente, o registra uno nuevo", async () => {
    const ana = { id: "c1", nombre: "Ana", apellido: "Paz", telefono: "1", email: null, estado: "Activo" };
    simularApi(rutas({ "GET clientes": pagina([ana]), "POST clientes": { ...ana, nombre: "Lola" } }));
    renderConProveedores(<PuntoDeVenta />);
    await agregarRogel();

    await tocar("Asociar cliente");
    await tocar("Seguir como consumidor final");
    await tocar("Asociar cliente");
    await tocar("Elegir");
    expect(screen.getByText("Ana Paz")).toBeInTheDocument();
    await tocar("Cambiar");
    await tocar("El cliente no está registrado");
    await tocar("Cancelar");
    await tocar("Seguir como consumidor final");
    const [, quitarCliente] = screen.getAllByRole("button", { name: "Quitar" });
    await userEvent.click(quitarCliente);
    expect(screen.getByRole("button", { name: "Asociar cliente" })).toBeInTheDocument();

    await tocar("Asociar cliente");
    await tocar("El cliente no está registrado");
    await escribir(/^Nombre/, "Lola");
    await escribir(/^Apellido/, "Paz");
    await escribir(/^Teléfono/, "3751000000");
    await tocar("Registrar y asociar");
    await tocar("Sí, registrar");

    expect(await screen.findByText("Lola Paz")).toBeInTheDocument();
  });

  it("sin coincidencias ofrece registrar al cliente", async () => {
    simularApi(rutas({ "GET clientes": pagina([]) }));
    renderConProveedores(<PuntoDeVenta />);
    await tocar("Asociar cliente");
    await escribir(/^Buscar por nombre, teléfono/, "zz");

    await tocar("Registrar cliente nuevo");

    expect(screen.getByRole("button", { name: "Registrar y asociar" })).toBeInTheDocument();
  });
});

describe.each([
  {
    pantalla: "ventas",
    Componente: BuscarVentas,
    ruta: "GET punto-venta/ventas",
    cargando: "Buscando ventas…",
    vacio: "Todavía no hay ventas registradas",
    sinCoincidencias: "No se encontraron ventas",
    campoNumero: /^Número de venta/,
    selector: ["Estado", "Anulada", "estado=Anulada"],
    errores: {
      numero: ["Mal número."],
      cliente: ["Mal cliente."],
      desde: ["Mal desde."],
      hasta: ["Mal hasta."],
      estado: ["Mal estado."],
      canal: ["Mal canal."],
    },
    items: [
      {
        id: "v1",
        numeroVenta: 7,
        fechaHora: "2026-12-01T15:00:00.000Z",
        canalOrigen: "Presencial",
        cliente: null,
        medioPago: null,
        estado: "Activa",
        total: 100,
      },
    ],
    enlace: "N° 7",
  },
  {
    pantalla: "cobros de pedidos",
    Componente: BuscarCobrosDePedidos,
    ruta: "GET punto-venta/cobros-de-pedidos",
    cargando: "Buscando cobros…",
    vacio: "Todavía no hay cobros de pedidos",
    sinCoincidencias: "No se encontraron cobros",
    campoNumero: /^Número de pedido/,
    selector: ["Concepto", "Sena", "concepto=Sena"],
    errores: {
      numero: ["Mal número."],
      cliente: ["Mal cliente."],
      desde: ["Mal desde."],
      hasta: ["Mal hasta."],
      concepto: ["Mal concepto."],
    },
    items: [
      {
        id: "c1",
        pedidoId: "p1",
        numeroPedido: 3,
        fechaHora: "2026-12-01T15:00:00.000Z",
        cliente: "Ana Paz",
        conceptoEtiqueta: "Seña",
        medioPago: "QR",
        monto: 50,
      },
    ],
    enlace: "N° 3",
  },
])("buscar $pantalla", (caso) => {
  const { Componente, ruta } = caso;

  it("lista, filtra y pagina", async () => {
    const llamadas = simularApi({ [ruta]: pagina(caso.items, 40, 0) });
    renderConProveedores(<Componente />);
    expect(await screen.findByRole("link", { name: caso.enlace })).toBeInTheDocument();

    await tocar("Siguiente");
    await waitFor(() => expect(ultimoPedido(llamadas)).toContain("pagina=2"));
    await userEvent.selectOptions(screen.getByLabelText(caso.selector[0]), caso.selector[1]);
    await waitFor(() => expect(ultimoPedido(llamadas)).toContain(caso.selector[2]));
    await elegirFecha(/^Desde/, "2026-12-01");
    await elegirFecha(/^Hasta/, "2026-12-02");
    await waitFor(() => expect(ultimoPedido(llamadas)).toContain("hasta=2026-12-02"));
    await escribir(/^Cliente/, "ana");
    await waitFor(() => expect(ultimoPedido(llamadas)).toContain("cliente=ana"));
    await escribir(caso.campoNumero, "7");
    await waitFor(() => expect(ultimoPedido(llamadas)).toContain("numero=7"));
    for (const etiqueta of ["Canal"].filter((e) => screen.queryByLabelText(e))) {
      await userEvent.selectOptions(screen.getByLabelText(etiqueta), "Online");
      await waitFor(() => expect(ultimoPedido(llamadas)).toContain("canal=Online"));
    }
  });

  it("una búsqueda que vuelve a quedar igual no consulta de nuevo", async () => {
    const llamadas = simularApi({ [ruta]: pagina([]) });
    renderConProveedores(<Componente />);
    expect(await screen.findByText(caso.vacio)).toBeInTheDocument();

    await escribir(caso.campoNumero, "7");
    await userEvent.clear(screen.getByLabelText(caso.campoNumero));
    await new Promise((listo) => setTimeout(listo, 400));

    expect(llamadas).toHaveBeenCalledTimes(1);
    await escribir(/^Cliente/, "zz");
    expect(await screen.findByText(caso.sinCoincidencias)).toBeInTheDocument();
  });

  it("marca los filtros que rechaza el servidor", async () => {
    simularApi({ [ruta]: falla(422, { errores: caso.errores as unknown as Record<string, string[]> }) });
    renderConProveedores(<Componente />);
    expect(screen.getByText(caso.cargando)).toBeInTheDocument();

    expect(await screen.findByText("Revisá los filtros marcados.")).toBeInTheDocument();
    for (const [texto] of Object.values(caso.errores)) {
      expect(screen.getByText(texto)).toBeInTheDocument();
    }
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i ofrece reintentar solo si sirve", async (estado, reintentos) => {
    const llamadas = simularApi({ [ruta]: falla(estado, { erroresGenerales: ["No se pudo."] }) });
    renderConProveedores(<Componente />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("cierre de caja", () => {
  const resumen = (cambios: Record<string, unknown> = {}) => ({
    fecha: "2026-12-01",
    desde: null,
    cantidadCobros: 2,
    totalEfectivo: 100,
    totalTransferencia: 0,
    totalQR: 0,
    totalGeneral: 100,
    totalDescuentos: 0,
    totalOnline: 0,
    conceptos: [{ nombre: "Ventas", cantidad: 2, monto: 100 }],
    ...cambios,
  });
  const cierre = { ...resumen(), id: "k1", hora: "20:00", realizadoPor: "Vanesa" };
  const hoy = "GET cierre-caja/hoy";

  it("muestra los días sin cerrar, el rechazo y registra el cierre", async () => {
    let intentos = 0;
    simularApi({
      [hoy]: { cerrado: false, resumen: resumen({ desde: "2026-11-29" }) },
      "POST cierre-caja": () => (intentos++ ? cierre : motivo("No se pudo cerrar.")),
    });
    renderConProveedores(<CierreDeCaja />);

    expect(await screen.findByText(/Quedaron días sin cerrar/)).toBeInTheDocument();
    await tocar("Confirmar cierre de caja");
    await tocar("Confirmar cierre");
    expect(await screen.findByText("No se pudo cerrar.")).toBeInTheDocument();
    await tocar("Volver");
    await tocar("Confirmar cierre de caja");
    await tocar("Confirmar cierre");

    expect(await screen.findByText(/quedó registrado a las 20:00/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Descargar/ })).toHaveAttribute("href", "/api/cierre-caja/k1/pdf");
  });

  it("sin movimientos lo dice", async () => {
    simularApi({ [hoy]: { cerrado: false, resumen: resumen({ cantidadCobros: 0, conceptos: [] }) } });
    renderConProveedores(<CierreDeCaja />);

    expect(await screen.findByText(/No se registraron movimientos/)).toBeInTheDocument();
    expect(screen.queryByText("Por concepto")).not.toBeInTheDocument();
  });

  it("si ya está cerrada informa quién la cerró", async () => {
    simularApi({ [hoy]: { cerrado: true, cierre } });
    renderConProveedores(<CierreDeCaja />);

    expect(await screen.findByText(/ya fue registrado por Vanesa/)).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i", async (estado, reintentos) => {
    const llamadas = simularApi({ [hoy]: falla(estado, { erroresGenerales: ["No se pudo."] }) });
    renderConProveedores(<CierreDeCaja />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("comprobante de venta", () => {
  it("de una compra online retirada, con descuento, cupón y vuelto", () => {
    renderConProveedores(
      <ComprobanteDeVenta
        venta={
          comprobante({
            canalOrigen: "Online",
            cliente: { nombre: "Ana Paz" },
            atendidoPor: "Ema",
            fechaHoraRetiro: "2026-12-02T12:00:00Z",
            fechaHoraRetiroEfectivo: "2026-12-02T13:00:00Z",
            porcentajeDescuento: 5,
            montoDescuento: 5,
            motivoDescuento: "Amiga",
            autorizoDescuento: "Vanesa",
            cupon,
            pago: { medio: "Efectivo", montoRecibido: 200, vuelto: 100, comprobante: "OP-1" },
          }) as never
        }
      />,
    );

    expect(screen.getByText("Motivo: Amiga")).toBeInTheDocument();
    expect(screen.getByText("Autorizó: Vanesa")).toBeInTheDocument();
    expect(screen.getByText("Retirada el")).toBeInTheDocument();
    expect(screen.getByText("OP-1")).toBeInTheDocument();
    expect(screen.getByText(/Cupón K7Q2/)).toBeInTheDocument();
  });

  it("con un pago que no fue en efectivo no muestra vuelto", () => {
    renderConProveedores(
      <ComprobanteDeVenta
        venta={
          comprobante({
            porcentajeDescuento: 5,
            pago: { medio: "QR", montoRecibido: null, vuelto: null, comprobante: null },
          }) as never
        }
      />,
    );

    expect(screen.queryByText("Vuelto")).not.toBeInTheDocument();
    expect(screen.queryByText(/Motivo:/)).not.toBeInTheDocument();
  });
});

describe("detalle de venta", () => {
  const leer = "GET punto-venta/ventas/v1";

  it("marca como retirada una compra online", async () => {
    let intentos = 0;
    simularApi({
      [leer]: comprobante({ retirable: true, estado: "PagadoPendienteDeRetiro" }),
      "POST punto-venta/ventas/v1/retirar": () =>
        intentos++ ? comprobante({ estado: "Retirada" }) : motivo("No se pudo marcar."),
    });
    renderConProveedores(<DetalleDeVentaPorRuta />);

    await tocar("Marcar como retirada");
    await tocar("Sí, la retiró");
    expect(await screen.findByText("No se pudo marcar.")).toBeInTheDocument();
    await tocar("Volver");
    await tocar("Marcar como retirada");
    await tocar("Sí, la retiró");

    expect(await screen.findByText(/quedó como retirada/)).toBeInTheDocument();
  });

  it("anula una venta", async () => {
    let intentos = 0;
    simularApi({
      [leer]: comprobante({ anulable: true }),
      "POST punto-venta/ventas/v1/anular": () =>
        intentos++ ? comprobante({ estado: "Anulada" }) : motivo("No se pudo anular."),
    });
    renderConProveedores(<DetalleDeVenta id="v1" />);

    await tocar("Anular venta");
    await tocar("Aceptar anulación");
    expect(await screen.findByText("No se pudo anular.")).toBeInTheDocument();
    await tocar("Volver");
    await tocar("Anular venta");
    await tocar("Aceptar anulación");

    expect(await screen.findByText(/La venta quedó anulada/)).toBeInTheDocument();
  });

  it("explica por qué no se puede anular", async () => {
    simularApi({ [leer]: comprobante({ motivoNoAnulable: "Ya está en un cierre de caja." }) });
    renderConProveedores(<DetalleDeVenta id="v1" />);

    expect(await screen.findByText("Ya está en un cierre de caja.")).toBeInTheDocument();
  });

  it.each([
    [404, 0],
    [500, 1],
  ])("ante un error %i", async (estado, reintentos) => {
    const llamadas = simularApi({ [leer]: falla(estado, { erroresGenerales: ["No se pudo."] }) });
    renderConProveedores(<DetalleDeVenta id="v1" />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

it("con dos líneas cambia solo la que se toca, y el descuento sin motivo se muestra solo", async () => {
  const producto = (id: string, nombre: string) => ({
    id,
    nombre,
    categoria: { id: "c1", nombre: "Tortas" },
    unidadBase: "unidad",
    unidadesDisponibles: 5,
    presentaciones: [{ id: `m-${id}`, nombre: "Unidad", precio: 100, maximo: 5 }],
  });
  simularApi({
    "GET punto-venta/productos": { productos: [producto("a", "Budín"), producto("b", "Tarta")] },
    "POST punto-venta/ventas/calcular": {
      lineas: [],
      subtotal: 200,
      porcentajeDescuento: 10,
      montoDescuento: 20,
      cupon: null,
      total: 180,
      cliente: null,
      montoRecibido: null,
      vuelto: null,
      montoFaltante: null,
    },
  });
  renderConProveedores(<PuntoDeVenta />);
  await tocar(/^Agregar Budín/);
  await tocar(/^Agregar Tarta/);
  const budin = screen.getByLabelText("Cantidad de Budín (Unidad)");
  const tarta = screen.getByLabelText("Cantidad de Tarta (Unidad)");

  await tocar(/^Agregar Budín/);
  await userEvent.click(boton("Quitar una unidad de Budín"));
  await userEvent.type(tarta, "2");
  expect(budin).toHaveValue(1);
  expect(tarta).toHaveValue(12);

  await userEvent.click(screen.getByLabelText("QR"));
  await waitFor(() => expect(boton("Finalizar venta")).toBeEnabled());
  await userEvent.click(boton("Finalizar venta"));
  expect(within(await screen.findByRole("dialog")).getByText("Descuento 10%")).toBeInTheDocument();
});
