import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DialogoDeCobro } from "@/components/pedidos-presenciales/DialogoDeCobro";
import { FormularioPedidoPresencial } from "@/components/pedidos-presenciales/FormularioPedidoPresencial";
import { NuevoPedidoPresencial } from "@/components/pedidos-presenciales/NuevoPedidoPresencial";
import { cuerpoEnviado, elegirRetiro, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { AccionesDelPedido } from "./AccionesDelPedido";
import { AgendaDePedidos } from "./AgendaDePedidos";
import { AgendaDeProduccion } from "./AgendaDeProduccion";
import { AvisoDeCancelaciones } from "./AvisoDeCancelaciones";
import { AvisoDeInsumos } from "./AvisoDeInsumos";
import { BotonAvanzar } from "./BotonAvanzar";
import { BuscarPedidos } from "./BuscarPedidos";
import { tonoDeEstado, tonoDePago } from "./compartido";
import { DetalleDePedidoPorRuta } from "./DetalleDePedidoNegocio";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "p1" }),
  usePathname: () => "/panel/pedidos",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.unstubAllGlobals());

const admin = { id: "u1", nombre: "Vane", rol: "Administrador" };
const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);
const elegir = (etiqueta: string | RegExp, valor: string) =>
  userEvent.selectOptions(screen.getByLabelText(etiqueta), valor);
const pagina = (items: unknown[], total = items.length, limite = 15) => ({ items, total, pagina: 1, limite });

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

const horarios = {
  hoy: "2026-12-01",
  aclaracion: "Los días tachados no se pueden elegir.",
  dias: [{ fecha: "2026-12-10", horas: ["08:00", "09:00"], horasPasadas: [] }],
};

describe("tonos de las insignias", () => {
  it("distingue lo pendiente, lo terminado y lo que está en curso", () => {
    expect(tonoDeEstado("PendienteDeSena")).toBe("aviso");
    expect(tonoDeEstado("Entregado")).toBe("apagado");
    expect(tonoDeEstado("Senado")).toBe("ok");
    expect(tonoDePago("PagadoCompleto")).toBe("ok");
    expect(tonoDePago("SenaPagada")).toBe("aviso");
    expect(tonoDePago("SinPagos" as never)).toBe("apagado");
  });
});

describe("avisos del inicio", () => {
  it("lista los pedidos con insumos para revisar y no muestra nada si no hay", async () => {
    simularApi({
      "GET pedidos/avisos-de-insumos": [
        { pedidoId: "p1", numero: 3, fechaRetiro: "2026-12-10T12:00:00Z", avisos: ["Falta harina."] },
      ],
    });
    const conAvisos = renderConProveedores(<AvisoDeInsumos />);
    expect(await screen.findByText("Falta harina.")).toBeInTheDocument();
    conAvisos.unmount();

    const llamadas = simularApi({ "GET pedidos/avisos-de-insumos": [] });
    const { container } = renderConProveedores(<AvisoDeInsumos />);
    await waitFor(() => expect(llamadas).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("una cancelación de un cliente sin teléfono no lo inventa", async () => {
    simularApi({
      "GET pedidos/cancelados-por-clientes": [
        {
          pedidoId: "p1",
          numero: 3,
          cliente: "Ana",
          telefono: null,
          tipoPedidoEtiqueta: "Torta",
          fechaRetiro: "2026-12-10T12:00:00Z",
          fechaCancelacion: "2026-12-01T12:00:00Z",
          conSena: false,
          montoRetenido: 0,
        },
      ],
    });
    renderConProveedores(<AvisoDeCancelaciones />);

    expect(await screen.findByText(/Cancelado el/)).not.toHaveTextContent("Teléfono");
  });

  it("la agenda sin permiso no ofrece reintentar", async () => {
    simularApi({ "GET pedidos/agenda": falla(403, { erroresGenerales: ["Sin permiso."] }) });
    renderConProveedores(<AgendaDePedidos />);

    expect(await screen.findByText("Sin permiso.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
  });
});

describe("agenda de producción: casos particulares", () => {
  const orden = (cambios: Record<string, unknown> = {}) => ({
    ordenId: "o1",
    pedidoId: "p1",
    numero: 7,
    cliente: "Rocío",
    telefono: null,
    tipoPedidoEtiqueta: "Torta",
    descripcion: null,
    fechaRetiro: "2026-12-10T18:00:00.000Z",
    fechaInicioSugerida: "2026-12-08",
    tiempoEstimadoDias: 1,
    ajusteManual: 0,
    diasDeTrabajo: 1,
    ajustable: true,
    estado: "Senado",
    enRiesgo: false,
    siguienteEstado: null,
    saldoPendiente: 0,
    ...cambios,
  });
  const agenda = (cambios: Record<string, unknown> = {}) => ({
    ordenes: [orden()],
    semanas: [],
    periodosNoLaborables: [],
    ...cambios,
  });
  const rutas = (datos: unknown, extra: Record<string, unknown> = {}) => ({
    "GET auth/yo": admin,
    "GET pedidos/agenda-produccion": datos,
    ...extra,
  });

  it("cuenta los atrasados y muestra los ajustes de días", async () => {
    simularApi(
      rutas(
        agenda({
          ordenes: [
            orden({ enRiesgo: true, ajusteManual: 2 }),
            orden({ ordenId: "o2", enRiesgo: true, ajusteManual: -1, estado: "EnProduccion" }),
            orden({ ordenId: "o3", estado: "ListoParaEntrega" }),
          ],
          semanas: [{ desde: "2026-12-07", hasta: "2026-12-13", pedidos: 1, capacidadMaxima: 10, alerta: false }],
        }),
      ),
    );
    renderConProveedores(<AgendaDeProduccion />);

    expect(await screen.findByText("Hay 2 pedidos que ya tendrían que haber empezado.")).toBeInTheDocument();
    expect(screen.getByText("(ajustado +2)", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("(ajustado -1)", { exact: false })).toBeInTheDocument();
    expect(screen.queryByText("Semana casi completa")).not.toBeInTheDocument();
    expect(screen.queryByText("Saldo a cobrar")).not.toBeInTheDocument();
  });

  it("ajusta los días, mostrando antes el rechazo", async () => {
    const ruta = "PATCH produccion/ordenes/o1/ajuste";
    let intentos = 0;
    const llamadas = simularApi(
      rutas(agenda(), {
        [ruta]: () =>
          intentos++
            ? { id: "o1" }
            : falla(422, { errores: { ajusteManual: ["Es demasiado."] }, erroresGenerales: ["No se pudo."] }),
      }),
    );
    renderConProveedores(<AgendaDeProduccion />);

    await tocar("Ajustar días");
    expect(screen.getByText(/El tiempo calculado es de 1 día\./)).toBeInTheDocument();
    await tocar("Cancelar");
    await tocar("Ajustar días");
    await userEvent.clear(screen.getByLabelText("Días de ajuste"));
    await escribir(/^Días de ajuste/, "9");
    await tocar("Guardar ajuste");
    expect(await screen.findByText("Es demasiado.")).toBeInTheDocument();
    expect(screen.getByText("No se pudo.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Días de ajuste"), "{backspace}2");
    expect(screen.queryByText("Es demasiado.")).not.toBeInTheDocument();
    await tocar("Guardar ajuste");

    await waitFor(() => expect(screen.queryByRole("button", { name: "Guardar ajuste" })).not.toBeInTheDocument());
    expect(cuerpoEnviado(llamadas, ruta)).toEqual({ ajusteManual: 2 });
  });

  it("avisa lo que pasó al avanzar un pedido", async () => {
    simularApi(
      rutas(
        agenda({
          ordenes: [
            orden({
              tiempoEstimadoDias: 3,
              siguienteEstado: { estado: "EnProduccion", accion: "Iniciar producción" },
            }),
          ],
        }),
        { "POST pedidos/p1/avanzar": {} },
      ),
    );
    renderConProveedores(<AgendaDeProduccion />);

    await tocar("Ajustar días");
    expect(screen.getByText(/3 días/)).toBeInTheDocument();
    await tocar("Cancelar");
    await tocar("Iniciar producción");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Iniciar producción" }));

    expect(await screen.findByText("El pedido entró en producción.")).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i", async (estado, reintentos) => {
    const llamadas = simularApi(rutas(falla(estado, { erroresGenerales: ["No se pudo."] })));
    renderConProveedores(<AgendaDeProduccion />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(reintentos);
    if (reintentos) await reintentar(llamadas);
  });
});

describe("avanzar un pedido: casos particulares", () => {
  const pedido = (estado: string, accion: string, saldoPendiente = 0) =>
    ({
      id: "p1",
      numero: 7,
      estado: "Senado",
      saldoPendiente,
      siguienteEstado: { estado, accion },
    }) as never;

  it("muestra el rechazo del servidor", async () => {
    simularApi({ "POST pedidos/p1/avanzar": motivo("Cambió de estado.") });
    renderConProveedores(<BotonAvanzar pedido={pedido("ListoParaEntrega", "Marcar listo")} />);

    await tocar("Marcar listo");
    expect(screen.getByText("Queda en las entregas pendientes.")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Marcar listo" }));
    expect(await screen.findByText("Cambió de estado.")).toBeInTheDocument();
    await tocar("Volver");

    expect(screen.queryByText("Cambió de estado.")).not.toBeInTheDocument();
  });

  it("sin pregunta propia usa el nombre de la acción y avisa que está listo", async () => {
    const alAvanzar = vi.fn();
    simularApi({ "POST pedidos/p1/avanzar": {} });
    renderConProveedores(<BotonAvanzar pedido={pedido("Senado", "Señar")} alAvanzar={alAvanzar} />);

    await tocar("Señar");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Señar" }));

    await waitFor(() => expect(alAvanzar).toHaveBeenCalledWith("Listo."));
  });

  it("si se cierra el cobro del saldo sin cobrar, no sigue con la entrega", async () => {
    simularApi({ "GET pedidos/p1/cobro": { cobro: null, motivoSinCobro: "Hay un pago en espera." } });
    renderConProveedores(<BotonAvanzar pedido={pedido("Entregado", "Confirmar entrega", 100)} />);

    await tocar("Confirmar entrega");
    await tocar("Cerrar");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("si no se puede consultar el saldo, deja reintentar", async () => {
    const llamadas = simularApi({ "GET pedidos/p1/cobro": motivo("Sin saldo.") });
    renderConProveedores(<DialogoDeCobro pedidoId="p1" abierto alCerrar={vi.fn()} />);

    expect(await screen.findByText("Sin saldo.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("modificar y cancelar un pedido: casos particulares", () => {
  const pedido = (cambios: Record<string, unknown> = {}) =>
    ({
      id: "p1",
      numero: 21,
      estado: "Senado",
      comercial: { tipoPedido: "Torta", saldoPendiente: 0 },
      diseno: { tematica: null, dedicatoria: null, imagenes: [] },
      acciones: {
        camposModificables: ["fechaRetiro", "tematica", "dedicatoria", "notasProduccion"],
        motivoSinModificar: null,
        motivoSinCancelar: null,
        siguienteEstado: null,
      },
      control: { retiro: { fecha: "2026-12-10", hora: "08:00" }, notasProduccion: null },
      ...cambios,
    }) as never;
  const horariosDelPanel = "GET pedidos-presenciales/horarios-retiro";

  it("no muestra acciones en un pedido terminado y explica por qué no se puede modificar", () => {
    const terminado = renderConProveedores(
      <AccionesDelPedido pedido={pedido({ estado: "Entregado" })} alTerminar={vi.fn()} />,
    );
    expect(terminado.container).toBeEmptyDOMElement();
    terminado.unmount();

    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({
          acciones: { camposModificables: [], motivoSinModificar: "No se puede.", siguienteEstado: null },
        })}
        alTerminar={vi.fn()}
      />,
    );
    expect(screen.getByText("No se puede.")).toBeInTheDocument();
  });

  it("cambia todos los datos, con el día y la hora nuevos", async () => {
    const alTerminar = vi.fn();
    let intentos = 0;
    const llamadas = simularApi({
      [horariosDelPanel]: horarios,
      "PATCH pedidos/p1": () =>
        intentos++ ? {} : falla(422, { errores: { fecha: ["Sin lugar."] }, erroresGenerales: ["Revisá."] }),
    });
    renderConProveedores(<AccionesDelPedido pedido={pedido()} alTerminar={alTerminar} />);
    await tocar("Modificar pedido");
    await tocar("Cancelar");
    await tocar("Modificar pedido");

    await elegirRetiro("2026-12-10", "09:00");
    await escribir(/^Temática y decoración/, "Flores");
    await escribir(/^Dedicatoria/, "Felicidades");
    await escribir(/^Notas de producción/, "Sin nueces");
    await tocar("Guardar cambios");
    await tocar("Volver");
    await tocar("Guardar cambios");
    await tocar("Sí, guardar cambios");
    expect(await screen.findByText("Sin lugar.")).toBeInTheDocument();
    expect(screen.getByText("Revisá.")).toBeInTheDocument();
    await tocar("Guardar cambios");
    await tocar("Sí, guardar cambios");

    await waitFor(() => expect(alTerminar).toHaveBeenCalledWith("Los cambios del pedido se guardaron."));
    expect(cuerpoEnviado(llamadas, "PATCH pedidos/p1")).toEqual({
      estadoVisto: "Senado",
      fecha: "2026-12-10",
      hora: "09:00",
      tematica: "Flores",
      dedicatoria: "Felicidades",
      notasProduccion: "Sin nueces",
    });
  });

  it("de una mesa dulce que solo admite notas, el resto queda como estaba", async () => {
    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({
          comercial: { tipoPedido: "MesaDulce", saldoPendiente: 0 },
          acciones: { camposModificables: ["notasProduccion"], siguienteEstado: null },
          control: { retiro: { fecha: "", hora: "" }, notasProduccion: "Antes" },
        })}
        alTerminar={vi.fn()}
      />,
    );
    await tocar("Modificar pedido");
    await userEvent.clear(screen.getByLabelText(/^Notas de producción/));
    await escribir(/^Notas de producción/, "Después");
    await tocar("Guardar cambios");

    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText("Después")).toBeInTheDocument();
    expect(within(dialogo).queryByText("Temática")).not.toBeInTheDocument();
  });

  it("de una mesa dulce que admite todo, no ofrece dedicatoria", async () => {
    simularApi({ [horariosDelPanel]: sinResponder });
    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({ comercial: { tipoPedido: "MesaDulce", saldoPendiente: 0 } })}
        alTerminar={vi.fn()}
      />,
    );
    await tocar("Modificar pedido");

    expect(screen.getByText("Cargando las fechas disponibles…")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Temática$/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Dedicatoria/)).not.toBeInTheDocument();
  });

  it("sin permiso para cambiar nada de eso, solo envía el estado que vio", async () => {
    const llamadas = simularApi({ "PATCH pedidos/p1": {} });
    renderConProveedores(
      <AccionesDelPedido pedido={pedido({ acciones: { camposModificables: [] } })} alTerminar={vi.fn()} />,
    );
    await tocar("Modificar pedido");
    await tocar("Guardar cambios");
    await tocar("Sí, guardar cambios");

    await waitFor(() => expect(cuerpoEnviado(llamadas, "PATCH pedidos/p1")).toEqual({ estadoVisto: "Senado" }));
  });

  it("sin permiso para cambiar notas ni temática, las filas no cambian", async () => {
    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({
          diseno: { tematica: "Circo", dedicatoria: "Hola", imagenes: [] },
          acciones: { camposModificables: [], siguienteEstado: null },
          control: { retiro: { fecha: "2026-12-10", hora: "08:00" }, notasProduccion: "Nota" },
        })}
        alTerminar={vi.fn()}
      />,
    );
    await tocar("Modificar pedido");
    await tocar("Guardar cambios");

    expect(within(await screen.findByRole("dialog")).queryByText("Circo")).not.toBeInTheDocument();
  });

  it("si no se pueden consultar las fechas, deja reintentar", async () => {
    const llamadas = simularApi({ [horariosDelPanel]: motivo("Sin fechas.") });
    renderConProveedores(<AccionesDelPedido pedido={pedido()} alTerminar={vi.fn()} />);
    await tocar("Modificar pedido");

    expect(await screen.findByText("Sin fechas.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("un día sin turnos cargados no ofrece horas", async () => {
    simularApi({ [horariosDelPanel]: horarios });
    renderConProveedores(
      <AccionesDelPedido
        pedido={pedido({ control: { retiro: { fecha: "2026-12-31", hora: "08:00" }, notasProduccion: null } })}
        alTerminar={vi.fn()}
      />,
    );
    await tocar("Modificar pedido");
    await userEvent.click(await screen.findByRole("group", { name: "Día y hora de retiro" }));

    const selector = await screen.findByRole("dialog", { name: "Día y hora de retiro" });
    expect(within(selector).queryByRole("option", { name: /horas/ })).not.toBeInTheDocument();
  });
});

describe("detalle de un pedido: casos particulares", () => {
  const detalle = {
    id: "p1",
    numero: 21,
    estado: "Senado",
    estadoEtiqueta: "Señado",
    fechaPedido: "2026-12-01T13:00:00Z",
    cliente: { nombre: "Ana", apellido: "Paz", telefono: null, email: null },
    comercial: {
      tipoPedido: "TortaConMesaDulce",
      tipoPedidoEtiqueta: "Torta con mesa dulce",
      canalEtiqueta: "En el local",
      montoTotal: 100,
      porcentajeSena: 50,
      montoSena: 50,
      montoAbonado: 50,
      saldoPendiente: 50,
      estadoPago: "SenaPagada",
      estadoPagoEtiqueta: "Seña pagada",
    },
    torta: { cubierta: null, pesoTotalKg: 1, porcionesTotales: 10, pisos: [], estimacion: null },
    mesaDulce: { items: [], subtotal: 0 },
    insumos: { avisos: [], insumos: [] },
    diseno: { tematica: null, dedicatoria: null, imagenes: [] },
    acciones: {
      camposModificables: [],
      motivoSinModificar: null,
      motivoSinCancelar: null,
      siguienteEstado: { estado: "EnProduccion", accion: "Iniciar producción" },
    },
    control: {
      fechaRetiro: "2026-12-10T12:00:00Z",
      retiro: { fecha: "2026-12-10", hora: "09:00" },
      fechaLimiteSena: "2026-12-02T12:00:00Z",
      fechaAcreditacionSena: null,
      fechaLimiteCancelacion: "2026-12-03T12:00:00Z",
      cancelacionVigente: false,
      historial: [],
      pagos: [],
      notasProduccion: null,
      notaParaCliente: "Traé una caja.",
      motivoCancelacion: null,
      ordenDeProduccion: { estado: "Pendiente", fechaInicioSugerida: "2026-12-08", tiempoEstimadoDias: 1 },
    },
  };

  it("muestra lo que falta, deja cobrar y avisa los cambios", async () => {
    simularApi({
      "GET pedidos/p1": detalle,
      "GET pedidos/p1/cobro": { cobro: null, motivoSinCobro: "Hay un pago en espera." },
      "POST pedidos/p1/avanzar": detalle,
    });
    renderConProveedores(<DetalleDePedidoPorRuta />);

    expect(await screen.findByText("Sin correo")).toBeInTheDocument();
    expect(screen.getByText("Este pedido no tiene desglose del precio.")).toBeInTheDocument();
    expect(screen.getByText("Sin productos cargados.")).toBeInTheDocument();
    expect(screen.getByText("Este pedido no lleva insumos con receta.")).toBeInTheDocument();
    expect(screen.getByText("Plazo para pagar la seña")).toBeInTheDocument();
    expect(screen.getByText("Vencido o no aplica")).toBeInTheDocument();
    expect(screen.getByText(/1 día de trabajo/)).toBeInTheDocument();
    expect(screen.getByText("Traé una caja.")).toBeInTheDocument();

    await tocar("Registrar cobro");
    await tocar("Cerrar");
    await tocar("Iniciar producción");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Iniciar producción" }));
    expect(await screen.findByText("El pedido entró en producción.")).toBeInTheDocument();
  });
});

describe("buscar pedidos: casos particulares", () => {
  const encontrado = {
    id: "p1",
    numero: 3,
    tipoPedidoEtiqueta: "Torta",
    canalEtiqueta: "Local",
    cliente: "Ana",
    telefono: null,
    fechaPedido: "2026-12-01T12:00:00Z",
    fechaRetiro: "2026-12-10T12:00:00Z",
    estado: "Senado",
    estadoEtiqueta: "Señado",
    montoTotal: 100,
  };
  const ruta = "GET pedidos";

  it("ordena como se pide", async () => {
    const llamadas = simularApi({ [ruta]: pagina([encontrado], 40, 0) });
    renderConProveedores(<BuscarPedidos />);
    await screen.findByRole("link", { name: "N° 3" });
    const ultimo = () => String(llamadas.mock.calls.at(-1)?.[0]);

    await elegir("Ordenar por", "compra");
    await waitFor(() => expect(ultimo()).toContain("orden=compra"));
    await elegir("Mostrar primero", "antiguo");
    await waitFor(() => expect(ultimo()).toContain("sentido=antiguo"));
  });

  it("una búsqueda que vuelve a quedar igual no consulta de nuevo", async () => {
    const llamadas = simularApi({ [ruta]: pagina([]) });
    renderConProveedores(<BuscarPedidos />);
    await screen.findByText("Todavía no hay pedidos registrados");

    await escribir(/^Número de pedido, nombre/, "a");
    await userEvent.clear(screen.getByLabelText(/^Número de pedido, nombre/));
    await new Promise((listo) => setTimeout(listo, 400));

    expect(llamadas).toHaveBeenCalledTimes(1);
  });

  it("marca los filtros rechazados y sin permiso no ofrece reintentar", async () => {
    simularApi({ [ruta]: falla(422, { errores: { estado: ["Mal estado."] } }) });
    const conErrores = renderConProveedores(<BuscarPedidos />);
    expect(await screen.findByText("Revisá los filtros marcados.")).toBeInTheDocument();
    conErrores.unmount();

    simularApi({ [ruta]: falla(403, { erroresGenerales: ["Sin permiso."] }) });
    renderConProveedores(<BuscarPedidos />);
    expect(await screen.findByText("Sin permiso.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
  });
});

describe("pedido presencial", () => {
  const opciones = {
    tipos: [
      { valor: "Torta", etiqueta: "Solo torta", anticipacionDias: 4 },
      { valor: "MesaDulce", etiqueta: "Solo mesa dulce", anticipacionDias: 15 },
      { valor: "TortaConMesaDulce", etiqueta: "Torta y mesa dulce", anticipacionDias: 20 },
    ],
    cubiertas: [
      { valor: "Crema", etiqueta: "Crema", precioPorKilo: 100 },
      { valor: "Pasta", etiqueta: "Pasta de azúcar", precioPorKilo: null },
    ],
    formas: [
      { valor: "Redonda", etiqueta: "Redonda" },
      { valor: "Otra", etiqueta: "Otra" },
    ],
    pesosPorPiso: [1, 2],
    // El formulario todavía contempla "Otro" en sabor y relleno.
    sabores: [{ valor: "Otro", etiqueta: "Otro" }],
    rellenos: [{ valor: "Otro", etiqueta: "Otro" }],
    mesaDulce: [{ productoId: "x1", nombre: "Alfajor", descripcion: null, precioDocena: 12, precioUnidad: 1 }],
    reglas: { maximoPisos: 5, pesoMinimoPorPisoKg: 1, multiploMesaDulce: 6, cantidadMinimaMesaDulce: 6 },
  } as never;
  const presupuesto = {
    pisos: [{ numeroPiso: 1, porciones: 10 }],
    pesoTotalKg: 1,
    porcionesTotales: 10,
    precioBaseTorta: 100,
    agregadosTorta: { montoFijoCubierta: 20, horasManoObra: 1.5, manoObra: 30 },
    subtotalMesaDulce: 6,
    total: 156,
    porcentajeSena: 50,
    sena: 78,
    saldo: 78,
  };
  const cliente = { id: "c1", nombre: "Ana", apellido: "Paz", telefono: "3751000000", email: null };
  const registro = (cobro: Record<string, unknown>) => ({
    pedidoId: "p9",
    numeroPedido: 9,
    total: 156,
    sena: 78,
    saldo: 78,
    cobro: { monto: 78, medioPago: "Efectivo", montoRecibido: null, vuelto: 0, comprobante: null, ...cobro },
  });
  const guardar = "POST pedidos-presenciales";
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET pedidos-presenciales/opciones": opciones,
    "GET pedidos-presenciales/horarios-retiro": horarios,
    "GET pedidos-presenciales/capacidad": { alerta: true, mensaje: "Semana casi completa." },
    "POST pedidos-presenciales/presupuesto": presupuesto,
    "POST pedidos-presenciales/revisar-armado": { errores: {} },
    [guardar]: registro({}),
    "GET clientes": pagina([cliente]),
    ...extra,
  });
  const dibujar = (extra?: Record<string, unknown>) => {
    const llamadas = simularApi(rutas(extra));
    renderConProveedores(
      <FormularioPedidoPresencial cliente={cliente as never} opciones={opciones} alRegistrar={vi.fn()} />,
    );
    return llamadas;
  };
  const retiroYCobro = async (medio = "Transferencia") => {
    await elegirRetiro("2026-12-10", "08:00");
    await userEvent.click(screen.getByRole("radio", { name: medio }));
  };
  const cobrar = async () => {
    await waitFor(() => expect(boton("Cobrar la seña y guardar el pedido")).toBeEnabled());
    await userEvent.click(boton("Cobrar la seña y guardar el pedido"));
  };

  it("arma una torta con mesa dulce con todos sus datos", async () => {
    const llamadas = dibujar();
    await userEvent.click(screen.getByRole("radio", { name: /Torta y mesa dulce/ }));
    await userEvent.click(screen.getByRole("radio", { name: /^Crema/ }));
    await elegir(/^Forma de la torta/, "Otra");
    await escribir(/^¿Qué forma/, "Libro");
    await tocar("Agregar un piso");
    await tocar("Quitar piso 2");
    await elegir(/^Peso del piso 1/, "1");
    await elegir(/^Sabor del bizcochuelo del piso 1/, "Otro");
    await escribir(/^¿Qué sabor/, "Coco");
    await elegir(/^Relleno del piso 1/, "Otro");
    await escribir(/^¿Qué relleno/, "Moka");
    await tocar("Agregar 6 unidades de Alfajor");
    await escribir(/^Temática/, "Circo");
    await escribir(/^Dedicatoria/, "Felicidades");
    await retiroYCobro();
    await escribir(/^Número de operación/, "OP-1");

    expect(await screen.findByText("Mano de obra (1,5 h)")).toBeInTheDocument();
    expect(await screen.findByText("Semana casi completa.")).toBeInTheDocument();
    await cobrar();
    await tocar("Volver");
    await cobrar();
    await tocar("Confirmar cobro");

    await waitFor(() => expect(cuerpoEnviado(llamadas, guardar)).toBeDefined());
    expect(cuerpoEnviado(llamadas, guardar)).toMatchObject({
      tipoPedido: "TortaConMesaDulce",
      cubierta: "Crema",
      pisos: [
        { forma: "Otra", formaPersonalizada: "Libro", saborPersonalizado: "Coco", rellenoPersonalizado: "Moka" },
      ],
      items: [{ productoId: "x1", cantidad: 6 }],
      tematica: "Circo",
      dedicatoria: "Felicidades",
      cobro: { medioPago: "Transferencia", comprobante: "OP-1" },
    });
  });

  it("de una mesa dulce no envía torta y muestra los errores de cada parte", async () => {
    const llamadas = dibujar({
      [guardar]: falla(422, {
        errores: {
          "items.0.cantidad": ["Son de a 6."],
          fecha: ["Muy pronto."],
          tematica: ["Muy larga."],
          cobro: ["Falta el cobro."],
        },
        erroresGenerales: ["No se guardó."],
      }),
    });
    await userEvent.click(screen.getByRole("radio", { name: /Solo mesa dulce/ }));
    expect(screen.queryByLabelText(/^Dedicatoria/)).not.toBeInTheDocument();
    await tocar("Agregar 6 unidades de Alfajor");
    await tocar("Quitar 6 unidades de Alfajor");
    await tocar("Agregar 6 unidades de Alfajor");
    await retiroYCobro("QR");
    await cobrar();
    await tocar("Confirmar cobro");

    expect(await screen.findByText("Son de a 6.")).toBeInTheDocument();
    expect(screen.getByText("Muy pronto.")).toBeInTheDocument();
    expect(screen.getByText("Muy larga.")).toBeInTheDocument();
    expect(screen.getByText("Falta el cobro.")).toBeInTheDocument();
    expect(screen.getByText("Revisá los campos marcados.")).toBeInTheDocument();
    expect(screen.getByText("No se guardó.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, guardar)).not.toHaveProperty("pisos");
  });

  it("muestra el error de la cubierta, de los pisos y de la lista de la mesa", async () => {
    dibujar({
      [guardar]: falla(422, {
        errores: { cubierta: ["Elegí la cubierta."], pisos: ["Revisá los pisos."] },
      }),
    });
    await retiroYCobro();
    await cobrar();
    await tocar("Confirmar cobro");

    expect(await screen.findByText("Elegí la cubierta.")).toBeInTheDocument();
    expect(screen.getByText("Revisá los pisos.")).toBeInTheDocument();
  });

  it("si el precio no se puede calcular, lo avisa", async () => {
    dibujar({ "POST pedidos-presenciales/presupuesto": motivo("Sin precios.") });

    expect(screen.getByText("Calculando el precio…")).toBeInTheDocument();
    expect(await screen.findByText("Sin precios.")).toBeInTheDocument();
    expect(screen.getByText("Completá los datos del pedido para ver el precio.")).toBeInTheDocument();
  });

  it("los datos incompletos no se avisan como error y las fechas se pueden reintentar", async () => {
    const llamadas = dibujar({
      "POST pedidos-presenciales/presupuesto": falla(400, { erroresGenerales: ["Incompleto."] }),
      "GET pedidos-presenciales/horarios-retiro": motivo("Sin fechas."),
    });

    expect(await screen.findByText("Sin fechas.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Calculando el precio…")).not.toBeInTheDocument());
    expect(screen.queryByText("Incompleto.")).not.toBeInTheDocument();
    await reintentar(llamadas);
  });

  const elegirCliente = async (extra: Record<string, unknown> = {}) => {
    const llamadas = simularApi(rutas(extra));
    renderConProveedores(<NuevoPedidoPresencial />);
    await tocar("Elegir");
    return llamadas;
  };

  it("sin teléfono el cliente no puede encargar", async () => {
    await elegirCliente({ "GET clientes": pagina([{ ...cliente, telefono: null }]) });

    expect(screen.getByText(/no tiene teléfono cargado/)).toBeInTheDocument();
    await tocar("Cambiar cliente");
    expect(screen.getByRole("heading", { name: "1. ¿Para quién es?" })).toBeInTheDocument();
  });

  it("espera las opciones y deja reintentar", async () => {
    await elegirCliente({ "GET pedidos-presenciales/opciones": sinResponder });
    expect(screen.getByText("Cargando las opciones…")).toBeInTheDocument();
  });

  it("si las opciones fallan lo dice", async () => {
    const llamadas = await elegirCliente({ "GET pedidos-presenciales/opciones": motivo("Sin opciones.") });
    expect(await screen.findByText("Sin opciones.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it.each([
    [{ montoRecibido: 100, vuelto: 22 }, "Vuelto"],
    [{ medioPago: "QR", comprobante: "OP-7" }, "OP-7"],
  ])("al registrar muestra el comprobante de la seña (%#)", async (cobro, texto) => {
    await elegirCliente({ [guardar]: registro(cobro) });
    await screen.findByRole("heading", { name: "Tipo de pedido" });
    await retiroYCobro();
    await cobrar();
    await tocar("Confirmar cobro");

    expect(await screen.findByText(/El pedido N° 9 de Ana Paz/)).toBeInTheDocument();
    expect(screen.getByText(texto)).toBeInTheDocument();
    await tocar("Tomar otro pedido");
    expect(screen.getByRole("heading", { name: "1. ¿Para quién es?" })).toBeInTheDocument();
  });

  it("registra al cliente en el momento y sigue con el pedido", async () => {
    simularApi(rutas({ "GET clientes": pagina([]), "POST clientes": { ...cliente, nombre: "Lola" } }));
    renderConProveedores(<NuevoPedidoPresencial />);

    await tocar("El cliente no está registrado");
    await tocar("Cancelar");
    await escribir(/^Buscar por nombre, teléfono/, "zz");
    await tocar("Registrar cliente nuevo");
    await escribir(/^Nombre/, "Lola");
    await escribir(/^Apellido/, "Paz");
    await escribir(/^Teléfono/, "3751000000");
    await tocar("Registrar y continuar");
    await tocar("Sí, registrar");

    expect(await screen.findByText("Lola Paz")).toBeInTheDocument();
  });
});
