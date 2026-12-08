import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { DetalleDePedidoNegocio } from "./DetalleDePedidoNegocio";

const detalle = (cambios = {}) => ({
  id: "p1",
  numero: 21,
  estado: "Senado",
  estadoEtiqueta: "Señado",
  fechaPedido: "2026-11-10T13:00:00.000Z",
  cliente: { nombre: "Rocío", apellido: "Pérez", telefono: "3751 40-1234", email: "rocio@correo.com" },
  comercial: {
    tipoPedido: "TortaConMesaDulce",
    tipoPedidoEtiqueta: "Torta con mesa dulce",
    canal: "Online",
    canalEtiqueta: "Tienda online",
    montoTotal: 100000,
    porcentajeSena: 50,
    montoSena: 50000,
    montoAbonado: 50000,
    saldoPendiente: 50000,
    estadoPago: "SenaPagada",
    estadoPagoEtiqueta: "Seña pagada",
  },
  torta: {
    cubierta: "Crema",
    pesoTotalKg: 3.5,
    porcionesTotales: 35,
    pisos: [
      { numeroPiso: 1, forma: "Redonda", pesoKg: 2.5, porciones: 25, sabor: "Chocolate", relleno: "Dulce de leche" },
      { numeroPiso: 2, forma: "Castillo", pesoKg: 1, porciones: 10, sabor: "Vainilla", relleno: "Mousse de maracuyá" },
    ],
    // Un pedido anterior al precio automático: diseño e insumos cargados a mano.
    estimacion: {
      precioKiloCubierta: null,
      montoFijoCubierta: null,
      horasManoObraPorKilo: null,
      costoDiseno: 3000,
      descripcionInsumosEspeciales: "Flores de azúcar",
      montoInsumosEspeciales: 2000,
      horasManoObra: 2.5,
      valorHoraAplicado: 4000,
      manoObra: 10000,
      subtotal: 15000,
    },
  },
  mesaDulce: {
    items: [{ nombre: "Cupcakes", cantidad: 12, precioUnitario: 500, subtotal: 6000 }],
    subtotal: 6000,
  },
  diseno: {
    tematica: "Dinosaurios",
    dedicatoria: "Feliz cumple",
    imagenes: [{ ruta: "pedidos/1.png", url: "https://almacenamiento.example/1.png?firmado" }],
  },
  acciones: {
    camposModificables: ["fechaRetiro", "tematica", "dedicatoria", "notasProduccion"],
    motivoSinModificar: null,
    motivoSinCancelar: null,
  },
  control: {
    fechaRetiro: "2026-12-05T15:00:00.000Z",
    retiro: { fecha: "2026-12-05", hora: "12:00" },
    fechaLimiteSena: null,
    fechaAcreditacionSena: "2026-11-10T15:00:00.000Z",
    fechaLimiteCancelacion: "2026-11-17T15:00:00.000Z",
    cancelacionVigente: true,
    historial: [
      { estado: "PendienteDeSena", estadoEtiqueta: "Pendiente de seña", estadoAnteriorEtiqueta: null, fechaHora: "2026-11-10T13:00:00.000Z", usuario: "Vanesa Gamón" },
      { estado: "Senado", estadoEtiqueta: "Señado", estadoAnteriorEtiqueta: "Pendiente de seña", fechaHora: "2026-11-10T15:00:00.000Z", usuario: null },
    ],
    pagos: [
      { fechaHora: "2026-11-10T15:00:00.000Z", tipoEtiqueta: "Seña", medioPago: "Billetera virtual", monto: 50000, estado: "Completado", estadoEtiqueta: "Acreditado", comprobante: "ord-123" },
    ],
    notasProduccion: "Sin nueces",
    notaParaCliente: null,
    motivoCancelacion: null,
    ordenDeProduccion: { fechaInicioSugerida: "2026-12-02", tiempoEstimadoDias: 3, estado: "Pendiente" },
  },
  ...cambios,
});

const respuesta = (cuerpo: unknown) => ({ status: 200, cuerpo });

const bloque = (nombre: string) => screen.getByRole("region", { name: nombre });

afterEach(() => vi.unstubAllGlobals());

describe("DetalleDePedidoNegocio", () => {
  it("muestra la carga y después el encabezado del pedido", async () => {
    simularRespuestas(respuesta(detalle()));
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando el pedido");
    expect(await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Torta con mesa dulce · Tienda online · Registrado el 10\/11\/2026 10:00 hs/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Volver a los pedidos" })).toHaveAttribute("href", "/panel/pedidos");
  });

  it("los bloques de cliente y datos comerciales muestran lo que calculó el servidor", async () => {
    simularRespuestas(respuesta(detalle()));
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    const cliente = bloque("Cliente");
    expect(within(cliente).getByText("Rocío Pérez")).toBeInTheDocument();
    expect(within(cliente).getByRole("link", { name: "3751 40-1234" })).toHaveAttribute("href", "tel:3751401234");
    expect(within(cliente).getByText("rocio@correo.com")).toBeInTheDocument();

    const comercial = bloque("Datos comerciales");
    expect(within(comercial).getByText("Seña (50%)")).toBeInTheDocument();
    expect(within(comercial).getByText(/100\.000/)).toBeInTheDocument();
    expect(within(comercial).getAllByText(/50\.000/)).toHaveLength(3);
    expect(within(comercial).getByText("Seña pagada")).toBeInTheDocument();
  });

  it("el bloque de torta trae los pisos, los totales y la estimación de costo", async () => {
    simularRespuestas(respuesta(detalle()));
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    const torta = bloque("Torta");
    expect(within(torta).getByText("Crema")).toBeInTheDocument();
    expect(within(torta).getByText("Castillo")).toBeInTheDocument();
    expect(within(torta).getByText("Vainilla · Mousse de maracuyá")).toBeInTheDocument();
    expect(within(torta).getByText("3.5 kg")).toBeInTheDocument();
    expect(within(torta).getByText("Flores de azúcar")).toBeInTheDocument();
    expect(within(torta).getByText(/2,5 h ×/)).toBeInTheDocument();
    expect(within(torta).getByText(/15\.000/)).toBeInTheDocument();
  });

  it("con el precio automático muestra el kilo y el monto fijo de la cubierta y las horas por kilo", async () => {
    const base = detalle();
    simularRespuestas(
      respuesta({
        ...base,
        torta: {
          ...base.torta,
          estimacion: {
            precioKiloCubierta: 38000,
            montoFijoCubierta: 5000,
            horasManoObraPorKilo: 0.5,
            costoDiseno: null,
            descripcionInsumosEspeciales: null,
            montoInsumosEspeciales: null,
            horasManoObra: 1.75,
            valorHoraAplicado: 4000,
            manoObra: 7000,
            subtotal: 12000,
          },
        },
      }),
    );
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    const torta = bloque("Torta");
    expect(within(torta).getByText("Precio del kilo de la cubierta")).toBeInTheDocument();
    expect(within(torta).getByText("Monto fijo de la cubierta")).toBeInTheDocument();
    expect(within(torta).getByText(/1,75 h \(0,5 h por kilo\)/)).toBeInTheDocument();
    expect(within(torta).queryByText("Diseño")).not.toBeInTheDocument();
  });

  it("el bloque de insumos muestra lo necesario, lo reservado y lo que falta, con los avisos", async () => {
    simularRespuestas(
      respuesta({
        ...detalle(),
        insumos: {
          insumos: [
            {
              insumoId: "i1",
              insumo: "Harina 0000",
              unidad: "kg",
              necesario: 0.48,
              reservado: 0.48,
              consumido: 0,
              faltante: 0,
              venceAntesDelRetiro: true,
            },
            {
              insumoId: "i2",
              insumo: "Manteca",
              unidad: "kg",
              necesario: 0.12,
              reservado: 0,
              consumido: 0,
              faltante: 0.12,
              venceAntesDelRetiro: false,
            },
          ],
          avisos: ["Faltan 0.12 kg de Manteca: se reservan cuando entre un lote."],
        },
      }),
    );
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    const insumos = bloque("Insumos");
    expect(within(insumos).getByText(/Faltan 0\.12 kg de Manteca/)).toBeInTheDocument();
    expect(within(insumos).getByText("Vence antes del retiro")).toBeInTheDocument();
    const fila = within(insumos).getByRole("row", { name: /Manteca/ });
    expect(within(fila).getAllByText("0,12 kg")).toHaveLength(2);
  });

  it("los bloques de mesa dulce y de diseño muestran los productos, la temática y las imágenes", async () => {
    simularRespuestas(respuesta(detalle()));
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    const mesa = bloque("Mesa dulce");
    expect(within(mesa).getByText("Cupcakes")).toBeInTheDocument();
    expect(within(mesa).getAllByText(/6\.000/)).toHaveLength(2);

    const diseno = bloque("Diseño");
    expect(within(diseno).getByText("Dinosaurios")).toBeInTheDocument();
    expect(within(diseno).getByText("Feliz cumple")).toBeInTheDocument();
    expect(within(diseno).getByRole("img", { name: "Imagen de referencia 1" })).toHaveAttribute(
      "src",
      "https://almacenamiento.example/1.png?firmado",
    );
  });

  it("el bloque de control trae el historial con quién hizo cada cambio, los pagos, la orden y el plazo de cancelación", async () => {
    simularRespuestas(respuesta(detalle()));
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    const control = bloque("Control");
    expect(within(control).getByText("05/12/2026 12:00 hs")).toBeInTheDocument();
    expect(within(control).getByText("Hasta el 17/11/2026 12:00 hs")).toBeInTheDocument();
    expect(within(control).getByText(/Empezar el 02\/12\/2026 · 3 días de trabajo/)).toBeInTheDocument();
    expect(within(control).getByText(/Sin nueces/)).toBeInTheDocument();

    const historial = within(control).getAllByRole("listitem");
    expect(historial[0]).toHaveTextContent("Pendiente de seña");
    expect(historial[0]).toHaveTextContent("Vanesa Gamón");
    expect(historial[1]).toHaveTextContent("(antes: Pendiente de seña)");
    expect(historial[1]).toHaveTextContent("Automático (sistema)");

    expect(within(control).getByText("Billetera virtual")).toBeInTheDocument();
    expect(within(control).getByText("Operación ord-123")).toBeInTheDocument();
    expect(within(control).getByText("Acreditado")).toBeInTheDocument();
  });

  it("un pedido solo de mesa dulce, cancelado y sin pagos, no muestra torta y explica lo que falta", async () => {
    simularRespuestas(
      respuesta(
        detalle({
          estado: "Cancelado",
          estadoEtiqueta: "Cancelado",
          torta: null,
          diseno: { tematica: null, dedicatoria: null, imagenes: [] },
          control: {
            ...detalle().control,
            fechaLimiteCancelacion: null,
            cancelacionVigente: false,
            pagos: [],
            ordenDeProduccion: null,
            notasProduccion: null,
            motivoCancelacion: "No se pagó la seña a tiempo.",
          },
        }),
      ),
    );
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);
    await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 });

    expect(screen.queryByRole("region", { name: "Torta" })).not.toBeInTheDocument();
    expect(screen.getByText("Motivo de la cancelación: No se pagó la seña a tiempo.")).toBeInTheDocument();
    expect(screen.getByText("Sin imágenes de referencia.")).toBeInTheDocument();
    expect(screen.getByText("Todavía no hay pagos registrados.")).toBeInTheDocument();
    expect(screen.queryByText(/Plazo de cancelación/)).not.toBeInTheDocument();
  });

  it("un pedido que no existe no ofrece reintentar", async () => {
    simularRespuestas(
      errorDelServidor(404, { codigo: "NO_ENCONTRADO", erroresGenerales: ["No encontramos ese pedido."] }),
    );
    renderConProveedores(<DetalleDePedidoNegocio id="otro" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No encontramos ese pedido.");
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
  });

  it("si falla la carga, deja reintentar", async () => {
    const simulado = simularRespuestas(
      errorDelServidor(500, { codigo: "ERROR_INTERNO", erroresGenerales: ["No pudimos cargar el pedido."] }),
      respuesta(detalle()),
    );
    renderConProveedores(<DetalleDePedidoNegocio id="p1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Intentar de nuevo" }));

    expect(await screen.findByRole("heading", { name: "Pedido N° 21", level: 1 })).toBeInTheDocument();
    expect(simulado).toHaveBeenCalledTimes(2);
  });
});
