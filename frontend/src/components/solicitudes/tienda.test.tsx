import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContenidoDelCarrito } from "@/components/carrito/CarritoLateral";
import { SelectorCantidad } from "@/components/carrito/SelectorCantidad";
import { CatalogoTienda } from "@/components/catalogo/CatalogoTienda";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { CalendarioDeRetiro } from "@/components/compras/CalendarioDeRetiro";
import { ResultadoCompra, ResultadoCompraPorRuta } from "@/components/compras/ResultadoCompra";
import { RetiroYPago } from "@/components/compras/RetiroYPago";
import type { ImagenSubida } from "@/types/solicitudes";
import { cuerpoEnviado, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { DetalleDePedido, DetalleDePedidoPorRuta } from "./DetalleDePedido";
import { FormularioSolicitud } from "./FormularioSolicitud";
import { ImagenesDeReferencia } from "./ImagenesDeReferencia";
import { MisPedidos } from "./MisPedidos";
import { nuevoPiso } from "./PisoDeTorta";
import { ResumenDeSolicitud } from "./ResumenDeSolicitud";
import { FiguraDeForma } from "./SelectorDeForma";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ id: "p1" }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = "";
});

const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

const DIA = /, 10 de diciembre de 2026/;
const horarios = {
  hoy: "2026-12-01",
  aclaracion: "Los días tachados no se pueden elegir.",
  dias: [{ fecha: "2026-12-10", horas: ["09:00"], horasPasadas: [] }],
};
const item = {
  id: "i1",
  productoId: "p1",
  nombre: "Chocotorta",
  imagen: null,
  presentacion: "Porción",
  cantidad: 2,
  precioUnitario: 100,
  subtotal: 200,
  aviso: null,
};
const carrito = { items: [item], cantidadTotal: 2, total: 200 };
const sinCupon = { cupon: null, total: 200, montoDescuento: 0, totalConCupon: 200, aviso: null };

describe("carrito: casos particulares", () => {
  const rutas = (extra: Record<string, unknown>) => ({
    "GET carrito": carrito,
    "GET compras/horarios-retiro": horarios,
    "GET compras/cupon": sinCupon,
    ...extra,
  });

  it("muestra el rechazo de un cambio aunque no sea de la cantidad", async () => {
    simularApi(rutas({ "PATCH carrito/items/i1": motivo("Ya no se vende.") }));
    renderConProveedores(<ContenidoDelCarrito alSeguirMirando={() => {}} />);

    await tocar("Agregar una unidad de Chocotorta, Porción");

    expect(await screen.findByText("Ya no se vende.")).toBeInTheDocument();
  });

  it("si no se puede sacar el producto, lo dice en el diálogo", async () => {
    simularApi(rutas({ "DELETE carrito/items/i1": motivo("No se pudo sacar.") }));
    renderConProveedores(<ContenidoDelCarrito alSeguirMirando={() => {}} />);
    const cantidad = await screen.findByLabelText("Cantidad de Chocotorta, Porción", { selector: "input" });
    await userEvent.clear(cantidad);
    await userEvent.type(cantidad, "0{Enter}");

    await tocar("Sí, sacarlo");
    const dialogo = screen.getByRole("dialog", { name: "¿Sacar este producto del carrito?" });
    expect(await within(dialogo).findByText("No se pudo sacar.")).toBeInTheDocument();
    await tocar("No, dejarlo");
  });

  it("salir del campo sin escribir no cambia la cantidad", async () => {
    const alCambiar = vi.fn();
    render(<SelectorCantidad valor={2} alCambiar={alCambiar} etiqueta="algo" />);

    await userEvent.click(screen.getByRole("textbox"));
    await userEvent.tab();

    expect(alCambiar).not.toHaveBeenCalled();
  });

  it("sin dirección propia, va al pago con el navegador", async () => {
    simularApi(rutas({ "POST compras": { ventaId: "v1", numeroVenta: 7, urlPago: "#pago" } }));
    renderConProveedores(<RetiroYPago carrito={carrito} hayAvisos={false} />);

    await tocar(DIA);
    await tocar("09:00 hs");
    await tocar("Proceder al pago");
    await tocar("Confirmar e ir a pagar");

    await waitFor(() => expect(window.location.hash).toBe("#pago"));
  });
});

describe("catálogo: casos particulares", () => {
  const producto = {
    id: "p1",
    nombre: "Budín",
    descripcion: null,
    imagenes: [],
    disponible: null,
    presentaciones: [{ id: "m1", nombre: "Unidad", precio: null, disponible: null }],
  };
  const catalogo = {
    categorias: [{ id: "c1", nombre: "Tortas", descripcion: null, productos: [producto] }],
    categoriasDisponibles: [{ id: "c1", nombre: "Tortas" }],
  };

  it("filtra por categoría, vuelve a todas y no repite una búsqueda igual", async () => {
    const llamadas = simularApi({ "GET auth/yo": falla(401), "GET catalogo": catalogo });
    renderConProveedores(<CatalogoTienda />);

    await tocar("Tortas");
    await tocar("Todas");
    expect(screen.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "true");
    const antes = llamadas.mock.calls.length;
    await escribir(/^Buscar un producto/, "a");
    await userEvent.clear(screen.getByLabelText(/^Buscar un producto/));
    await new Promise((listo) => setTimeout(listo, 400));

    expect(llamadas.mock.calls.length).toBe(antes);
  });

  it("un producto sin foto usa la imagen genérica", () => {
    render(<TarjetaProducto producto={producto as never} />);

    expect(screen.getByRole("img")).toHaveAttribute("src", "/catalogo/sin-imagen.svg");
  });
});

describe("calendario de retiro: casos particulares", () => {
  it("sin días con lugar abre en el mes de hoy y se puede pasar al siguiente", async () => {
    render(
      <CalendarioDeRetiro
        etiqueta="Día"
        hoy="2026-12-30"
        dias={[{ fecha: "2027-01-02", horas: [], horasPasadas: [] }]}
        valor=""
        alElegir={vi.fn()}
      />,
    );
    expect(screen.getByText("diciembre de 2026")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Mes siguiente" }));

    expect(screen.getByText("enero de 2027")).toBeInTheDocument();
  });
});

describe("resultado de una compra: casos particulares", () => {
  const compra = {
    id: "p1",
    numeroVenta: 7,
    fechaHora: "2026-12-01T12:00:00Z",
    estado: "PagadoPendienteDeRetiro",
    items: [{ nombre: "Budín", presentacion: "Unidad", cantidad: 1, precioUnitario: 100, subtotal: 100 }],
    montoTotal: 90,
    descuentoCupon: 10,
    fechaHoraRetiro: "2026-12-10T12:00:00Z",
    fechaHoraRetiroEfectivo: null,
    pago: null,
    esperandoConfirmacion: false,
  };

  it("muestra el descuento del cupón y no inventa el medio de pago", async () => {
    simularApi({ "GET compras/p1": compra, "GET carrito": carrito });
    renderConProveedores(<ResultadoCompraPorRuta />);

    expect(await screen.findByText("Descuento del cupón")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("deja reintentar si falla la consulta", async () => {
    const llamadas = simularApi({ "GET compras/p1": motivo("Sin compra.") });
    renderConProveedores(<ResultadoCompra id="p1" />);

    expect(await screen.findByText("Sin compra.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("pedido propio: casos particulares", () => {
  const sena = { monto: 50, fechaLimite: null, puedePagar: true, esperandoConfirmacion: false, aviso: "No vuelve." };
  const pedido = (cambios: Record<string, unknown> = {}) => ({
    tipo: "Pedido",
    id: "p1",
    numero: 21,
    tipoEtiqueta: "Torta",
    descripcion: null,
    fechaRetiro: null,
    montoTotal: 100,
    montoAbonado: 0,
    estado: "PendienteDeSena",
    estadoEtiqueta: "Pendiente de seña",
    mensaje: null,
    saldoPendiente: null,
    fechaLimiteCancelacion: null,
    sena,
    saldo: null,
    cancelacion: null,
    ...cambios,
  });
  const detalle = "GET mis-pedidos/pedidos/p1";
  const verificar = "POST pagos-online/pedidos/p1/verificar-pago";

  it("va a pagar la seña con el navegador, y antes se puede volver", async () => {
    simularApi({ [detalle]: pedido(), "POST pagos-online/pedidos/p1/sena": { urlPago: "#sena" } });
    renderConProveedores(<DetalleDePedidoPorRuta />);

    expect(await screen.findByText("—")).toBeInTheDocument();
    await tocar("Pagar la seña");
    await tocar("Volver");
    await tocar("Pagar la seña");
    await tocar("Entiendo, ir a pagar");

    await waitFor(() => expect(window.location.hash).toBe("#sena"));
  });

  it("antes de pagar el saldo se puede volver", async () => {
    simularApi({
      [detalle]: pedido({ sena: null, saldo: { monto: 50, puedePagar: true, esperandoConfirmacion: false } }),
    });
    renderConProveedores(<DetalleDePedido id="p1" />);

    await tocar("Pagar el saldo");
    await tocar("Volver");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it.each([
    ["la seña", { sena: { ...sena, esperandoConfirmacion: true } }, "Estamos esperando la confirmación de tu pago…"],
    [
      "el saldo",
      { sena: null, saldo: { monto: 50, puedePagar: false, esperandoConfirmacion: true } },
      "Estamos esperando la confirmación del pago del saldo…",
    ],
  ])("mientras espera %s, deja verificar y avisa si no se puede", async (_, cambios, texto) => {
    const llamadas = simularApi({ [detalle]: pedido(cambios), [verificar]: motivo("MercadoPago no responde.") });
    renderConProveedores(<DetalleDePedido id="p1" />);

    expect(await screen.findByText(texto)).toBeInTheDocument();
    await tocar("Verificar el pago ahora");

    expect(await screen.findByText("MercadoPago no responde.")).toBeInTheDocument();
    expect(llamadas).toHaveBeenCalled();
  });

  it("al verificar bien, vuelve a consultar el pedido", async () => {
    let consultas = 0;
    simularApi({
      [detalle]: () => pedido(consultas++ < 2 ? { sena: { ...sena, esperandoConfirmacion: true } } : { sena: null }),
      [verificar]: undefined,
    });
    renderConProveedores(<DetalleDePedido id="p1" />);

    await tocar("Verificar el pago ahora");

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Verificar el pago ahora" })).not.toBeInTheDocument(),
    );
  });

  it("en la lista, un pedido sin fecha de retiro no la inventa", async () => {
    simularApi({ "GET mis-pedidos": [{ ...pedido(), fechaCompra: "2026-12-01T12:00:00Z" }] });
    renderConProveedores(<MisPedidos />);

    expect(await screen.findByText("—")).toBeInTheDocument();
  });
});

describe("piezas del pedido", () => {
  it("el primer piso no tiene forma que copiar", () => {
    expect(nuevoPiso([])).toMatchObject({ forma: "", formaPersonalizada: "" });
  });

  it("una forma sin dibujo propio usa el genérico", () => {
    const { container } = render(<FiguraDeForma forma="Hexagonal" />);

    expect(container.querySelector("text")).toHaveTextContent("?");
  });

  it("el resumen suma decoración y mano de obra y detalla la mesa dulce", () => {
    render(
      <ResumenDeSolicitud
        calculando={false}
        conTorta
        aviso="Aviso."
        estimacion={
          {
            pesoTotalKg: 1,
            porcionesTotales: 10,
            precioBaseTorta: null,
            agregadosTorta: { montoFijoCubierta: 20, manoObra: 30 },
            items: [{ productoId: "x", nombre: "Alfajor", cantidad: 6, subtotal: 60 }],
            subtotalMesaDulce: 60,
            totalEstimado: null,
            senaEstimada: null,
            saldoEstimado: null,
          } as never
        }
      />,
    );

    expect(screen.getByText("Decoración y mano de obra")).toBeInTheDocument();
    expect(screen.getByText("6 × Alfajor")).toBeInTheDocument();
    expect(screen.getByText("Subtotal de mesa dulce")).toBeInTheDocument();
  });
});

describe("imágenes de referencia", () => {
  const archivo = (nombre: string) => new File(["x"], nombre, { type: "image/png" });
  const subida = (ruta: string): ImagenSubida => ({ ruta, url: `/${ruta}.png` });
  const subir = "POST solicitudes/imagenes";

  function Prueba({ maximo = 2, error }: { maximo?: number; error?: string }) {
    const [imagenes, setImagenes] = useState<ImagenSubida[]>([]);
    return (
      <ImagenesDeReferencia
        imagenes={imagenes}
        maximo={maximo}
        deshabilitado={false}
        error={error}
        alCambiar={setImagenes}
      />
    );
  }
  const entrada = (contenedor: HTMLElement) => contenedor.querySelector<HTMLInputElement>('input[type="file"]')!;

  it("sube las que entran, avisa las rechazadas y deja quitarlas", async () => {
    const respuestas = [
      falla(422, { errores: { imagen: ["Es muy grande."] } }),
      motivo("No se pudo subir."),
      subida("uno"),
      subida("dos"),
    ];
    simularApi({ [subir]: () => respuestas.shift() });
    const { container } = renderConProveedores(<Prueba error="Revisá las imágenes." />);
    const abrir = vi.spyOn(entrada(container), "click");
    await tocar("Agregar imágenes");
    expect(abrir).toHaveBeenCalled();

    await userEvent.upload(
      entrada(container),
      ["a.png", "b.png", "c.png", "d.png", "e.png"].map(archivo),
    );

    expect(await screen.findByText("a.png: Es muy grande.")).toBeInTheDocument();
    expect(screen.getByText("b.png: No se pudo subir.")).toBeInTheDocument();
    expect(screen.getByText("e.png: Podés adjuntar hasta 2 imágenes.")).toBeInTheDocument();
    expect(screen.getByText("Revisá las imágenes.")).toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button", { name: "Quitar" })[0]);
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  it("no hace nada si no se elige ningún archivo", () => {
    const llamadas = simularApi({});
    const { container } = renderConProveedores(<Prueba />);

    fireEvent.change(entrada(container), { target: { files: [] } });
    fireEvent.change(entrada(container), { target: { files: null } });

    expect(llamadas).not.toHaveBeenCalled();
  });

  it("avisa que está subiendo y tolera que la pantalla se cierre antes", async () => {
    let terminar: (valor: unknown) => void = () => {};
    const llamadas = simularApi({ [subir]: () => new Promise((listo) => (terminar = listo)) });
    const { container, unmount } = renderConProveedores(<Prueba />);

    await userEvent.upload(entrada(container), archivo("a.png"));
    expect(screen.getByRole("button", { name: "Subiendo…" })).toBeInTheDocument();
    await waitFor(() => expect(llamadas).toHaveBeenCalled());
    unmount();
    terminar(subida("uno"));
    await new Promise((listo) => setTimeout(listo, 20));
  });
});

describe("compra de un pedido: casos particulares", () => {
  const opciones = {
    tipos: [],
    cubiertas: [{ valor: "Crema", etiqueta: "Crema", precioPorKilo: null }],
    formas: [{ valor: "Redonda", etiqueta: "Redonda" }],
    pesosPorPiso: [1],
    sabores: [{ valor: "Coco", etiqueta: "Coco" }],
    rellenos: [{ valor: "Moka", etiqueta: "Moka" }],
    mesaDulce: [
      { productoId: "x", nombre: "Alfajor", descripcion: null, imagen: null, precioDocena: 12, precioUnidad: 1 },
    ],
    reglas: {
      maximoPisos: 5,
      pesoMinimoPorPisoKg: 1,
      cantidadMinimaMesaDulce: 6,
      multiploMesaDulce: 6,
      maximoImagenes: 5,
      porcentajeSena: 50,
    },
    textos: {
      avisoSena: "Seña del 50%.",
      avisoNoReintegro: "No se devuelve.",
      plazoCancelacion: { Torta: "24 horas.", MesaDulce: "4 días.", TortaConMesaDulce: "7 días." },
      terminosMesaDulce: ["Abonás la seña."],
    },
  };
  const estimacion = {
    pisos: [],
    pesoTotalKg: 0,
    porcionesTotales: 0,
    precioBaseTorta: null,
    agregadosTorta: null,
    items: [{ productoId: "x", nombre: "Alfajor", cantidad: 6, subtotal: 6 }],
    subtotalMesaDulce: 6,
    totalEstimado: 6,
    senaEstimada: 3,
    saldoEstimado: 3,
  };
  const comprar = "POST mis-pedidos";
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET solicitudes/opciones": opciones,
    "GET solicitudes/horarios-retiro": horarios,
    "POST solicitudes/estimar": estimacion,
    "POST solicitudes/revisar-armado": { errores: {} },
    [comprar]: { urlPago: "#compra" },
    ...extra,
  });
  const confirmar = async () => {
    await tocar("Confirmar compra");
    const pagar = await screen.findByRole("button", { name: "Confirmar y pagar la seña" });
    await waitFor(() => expect(pagar).toBeEnabled(), { timeout: 4000 });
    await userEvent.click(pagar);
  };
  const retiro = async () => {
    await tocar(DIA);
    await tocar("09:00 hs");
  };

  it("compra una mesa dulce y va a pagar con el navegador", async () => {
    const llamadas = simularApi(rutas());
    renderConProveedores(<FormularioSolicitud tipoInicial="MesaDulce" />);

    await tocar("Agregar 6 unidades de Alfajor");
    await escribir(/^Temática$/, "Circo");
    await userEvent.click(screen.getByRole("checkbox", { name: /Leí y acepto/ }));
    await retiro();
    await confirmar();

    await waitFor(() => expect(window.location.hash).toBe("#compra"));
    expect(cuerpoEnviado(llamadas, comprar)).toMatchObject({
      tipoPedido: "MesaDulce",
      tematica: "Circo",
      aceptaTerminos: true,
      imagenes: [],
      montoSenaInformado: 3,
    });
  });

  it("muestra el resumen de la mesa en la confirmación y los errores de cada campo", async () => {
    const llamadas = simularApi(
      rutas({
        [comprar]: falla(422, { errores: { pisos: ["Revisá los pisos."], tematica: ["Muy larga."] } }),
        "POST solicitudes/imagenes": { ruta: "uno", url: "/uno.png" },
      }),
    );
    const { container } = renderConProveedores(<FormularioSolicitud tipoInicial="Torta" alRedirigir={vi.fn()} />);
    await screen.findByRole("group", { name: "Piso 1" });
    await userEvent.click(screen.getByRole("checkbox", { name: /Quiero agregar una mesa dulce/ }));
    await tocar("Agregar 6 unidades de Alfajor");
    await escribir(/^Temática y decoración/, "Circo");
    await escribir(/^Dedicatoria/, "Feliz");
    await userEvent.upload(
      container.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File(["x"], "a.png", { type: "image/png" }),
    );
    await screen.findByRole("img", { name: "Imagen de referencia 1" });
    await retiro();
    await tocar("Confirmar compra");
    expect(
      await within(screen.getByRole("dialog")).findByText("6 × Alfajor", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    await tocar("Volver");
    await confirmar();

    expect(await screen.findByText("Revisá los pisos.")).toBeInTheDocument();
    expect(screen.getByText("Muy larga.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, comprar)).toMatchObject({ dedicatoria: "Feliz", imagenes: ["uno"] });
  });

  it("deja reintentar las opciones y las fechas", async () => {
    const llamadas = simularApi({ "GET solicitudes/opciones": motivo("Sin opciones.") });
    const sinOpciones = renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    expect(await screen.findByText("Sin opciones.")).toBeInTheDocument();
    await reintentar(llamadas);
    sinOpciones.unmount();

    const conFechas = simularApi(
      rutas({ "GET solicitudes/horarios-retiro": motivo("Sin fechas."), "POST solicitudes/estimar": sinResponder }),
    );
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    expect(await screen.findByText("Sin fechas.")).toBeInTheDocument();
    await reintentar(conFechas);
  });
});
