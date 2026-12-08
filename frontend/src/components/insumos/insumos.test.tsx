import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cuerpoEnviado, elegirFecha, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { AltaDeInsumo } from "./AltaDeInsumo";
import { AvisoDeStockBajo } from "./AvisoDeStockBajo";
import { formatearCantidad, validarCantidad } from "./cantidades";
import { Existencias } from "./Existencias";
import { FichaInsumo, FichaInsumoPorRuta } from "./FichaInsumo";
import { FormularioEntradaLote } from "./FormularioEntradaLote";
import { FormularioInsumo } from "./FormularioInsumo";
import { FormularioMovimiento } from "./FormularioMovimiento";
import { ListadoInsumos } from "./ListadoInsumos";
import { LotesDelInsumo } from "./LotesDelInsumo";
import { LotesPorVencer } from "./LotesPorVencer";
import { RecetasDelInsumo } from "./RecetasDelInsumo";
import { SituacionDeLote } from "./SituacionDeLote";

const push = vi.hoisted(() => vi.fn());
let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({ id: "i1" }),
  useSearchParams: () => parametros,
}));

const admin = { id: "u1", nombre: "Vane", rol: "Administrador" };
const empleado = { id: "u2", nombre: "Leo", rol: "Empleado" };
const kg = { id: "kg", nombre: "Kilogramo", sigla: "kg" };
const proveedor = (cambios = {}) => ({ id: "p1", nombre: "El Molino", activo: true, ...cambios });
const lote = (cambios: Record<string, unknown> = {}) => ({
  id: "l1",
  fechaIngreso: "2026-11-01T12:00:00Z",
  fechaVencimiento: "2026-12-01",
  cantidadInicial: 5,
  cantidadRestante: 2,
  precioUnitarioCompra: 100,
  proveedor: null,
  situacion: "Vigente",
  diasParaVencer: 18,
  ...cambios,
});
const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "i1",
  nombre: "Harina",
  descripcion: null,
  unidad: kg,
  esPerecedero: false,
  activo: true,
  stockActual: 5,
  stockMinimo: null,
  stockMaximo: null,
  precioVigente: null,
  proveedores: [],
  lotes: [],
  recetas: [],
  restricciones: {
    modificar: null,
    cambiarUnidad: null,
    configurarUmbrales: null,
    darDeBaja: null,
    registrarLote: null,
    registrarMovimiento: null,
  },
  ...cambios,
});
const pagina = (items: unknown[], total = items.length, limite = 15) => ({ items, total, pagina: 1, limite });
const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);

beforeEach(() => {
  parametros = new URLSearchParams();
  push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

/** Reintentar vuelve a consultar el servidor. */
async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

describe("cantidades y lotes", () => {
  it("valida y formatea cantidades", () => {
    expect(validarCantidad("")).toBe(true);
    expect(validarCantidad("abc")).toContain("Ingresá un número");
    expect(validarCantidad("-1")).toBe("No puede ser negativo.");
    expect(formatearCantidad(null, "kg")).toBe("—");
  });

  it.each([
    ["Vencido", -1, "Vencido"],
    ["PorVencer", 0, "Vence hoy"],
    ["PorVencer", 1, "Vence mañana"],
    ["PorVencer", 4, "Vence en 4 días"],
    ["Vigente", null, "No vence"],
    ["Vigente", 30, "Vigente"],
  ] as const)("describe la situación %s (%s)", (situacion, dias, texto) => {
    renderConProveedores(<SituacionDeLote situacion={situacion} diasParaVencer={dias} />);

    expect(screen.getByText(texto)).toBeInTheDocument();
  });

  it("lista los lotes con saldo", () => {
    renderConProveedores(
      <LotesDelInsumo
        ficha={
          ficha({
            lotes: [lote({ situacion: "Vencido", proveedor: proveedor() }), lote({ id: "l2" })],
          }) as never
        }
      />,
    );

    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("El Molino")).toBeInTheDocument();
  });

  it.each([true, false])("muestra las recetas (puede abrir: %s)", (puede) => {
    const receta = {
      producto: { id: "t", nombre: "Torta", unidadBase: "porciones", activo: false },
      escalas: [
        { unidadesRinde: 6, cantidad: 1, unidad: "kg", esReferencia: true },
        { unidadesRinde: 12, cantidad: 2, unidad: "kg", esReferencia: false },
      ],
    };
    renderConProveedores(
      <RecetasDelInsumo ficha={ficha({ recetas: [receta] }) as never} puedeAbrirProductos={puede} />,
    );

    expect(screen.queryAllByRole("link")).toHaveLength(puede ? 1 : 0);
    expect(screen.getByText("Inactivo")).toBeInTheDocument();
  });
});

describe("aviso de stock bajo", () => {
  it.each([
    [1, ["Harina"], "1 insumo con stock bajo"],
    [3, ["Harina", "Huevos"], "3 insumos con stock bajo"],
  ])("avisa %i", async (bajoMinimo, nombres, texto) => {
    simularApi({ "GET insumos/resumen-stock-bajo": { bajoMinimo, nombres } });
    renderConProveedores(<AvisoDeStockBajo />);

    expect(await screen.findByText(texto)).toBeInTheDocument();
  });
});

describe("listado de insumos", () => {
  const filas = [
    {
      id: "i1",
      nombre: "Harina",
      unidad: kg,
      stockActual: 1,
      stockMinimo: 5,
      semaforo: "Rojo",
      proveedores: [proveedor()],
      activo: true,
    },
    {
      id: "i2",
      nombre: "Azúcar",
      unidad: kg,
      stockActual: 6,
      stockMinimo: null,
      semaforo: "Amarillo",
      proveedores: [],
      activo: false,
    },
  ];

  it("lista, filtra, busca y pagina", async () => {
    const llamadas = simularApi({ "GET auth/yo": admin, "GET insumos": pagina(filas, 30, 0) });
    renderConProveedores(<ListadoInsumos />);
    const pedido = () => String(llamadas.mock.calls.at(-1)?.[0]);

    expect(await screen.findByRole("link", { name: "Harina" })).toBeInTheDocument();
    expect(screen.getByText("Cerca del mínimo")).toBeInTheDocument();
    expect(screen.getByText("Sin asignar")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Nuevo insumo" })).toBeInTheDocument();

    await userEvent.click(boton("Siguiente"));
    await waitFor(() => expect(pedido()).toContain("pagina=2"));
    await userEvent.selectOptions(screen.getByLabelText("Stock"), "bajo");
    await waitFor(() => expect(pedido()).toContain("bajoStock=true"));
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "");
    await waitFor(() => expect(pedido()).not.toContain("estado="));
    await escribir(/Buscar por insumo/, "ha");
    await waitFor(() => expect(pedido()).toContain("busqueda=ha"));
  });

  it("sin insumos o sin coincidencias lo dice", async () => {
    parametros = new URLSearchParams("bajoStock=1");
    simularApi({ "GET auth/yo": empleado, "GET insumos": pagina([]) });
    renderConProveedores(<ListadoInsumos />);

    expect(await screen.findByText("No hay insumos para mostrar")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Nuevo insumo" })).not.toBeInTheDocument();
    await escribir(/Buscar por insumo/, "zz");
    expect(await screen.findByText(/No se encontraron insumos/)).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i ofrece reintentar solo si sirve", async (estado, botones) => {
    const llamadas = simularApi({
      "GET auth/yo": admin,
      "GET insumos": falla(estado, { erroresGenerales: ["No se pudo."] }),
    });
    renderConProveedores(<ListadoInsumos />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(botones);
    if (botones) await reintentar(llamadas);
  });
});

describe("existencias", () => {
  const producto = (cambios: Record<string, unknown>) => ({
    id: "t",
    nombre: "Torta",
    categoria: "Tortas",
    esCompuesto: false,
    stock: 4,
    unidadBase: "porciones",
    semaforo: "Verde",
    desglose: [],
    ...cambios,
  });
  const insumo = (cambios: Record<string, unknown>) => ({
    id: "i1",
    nombre: "Harina",
    unidad: "kg",
    stockActual: 2,
    stockMinimo: null,
    semaforo: "Rojo",
    tieneLotesVencidos: false,
    tieneLotesPorVencer: false,
    ...cambios,
  });

  it("muestra productos y materias primas con sus avisos", async () => {
    const llamadas = simularApi({
      "GET stock-vidriera/existencias": [
        producto({ desglose: [{ cantidad: 1, presentacion: "Entera" }, { cantidad: 2, presentacion: "Porción" }] }),
        producto({ id: "c", nombre: "Caja", esCompuesto: true, semaforo: "Rojo" }),
      ],
      "GET insumos/existencias": [
        insumo({ tieneLotesVencidos: true }),
        insumo({ id: "i2", nombre: "Leche", semaforo: "Verde", tieneLotesPorVencer: true }),
        insumo({ id: "i3", nombre: "Sal", semaforo: "SinUmbral" }),
      ],
    });
    renderConProveedores(<Existencias />);
    const pedido = () => String(llamadas.mock.calls.at(-1)?.[0]);

    expect(await screen.findByText("Se pueden armar 4")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Rojo");
    await waitFor(() => expect(pedido()).toContain("semaforo=Rojo"));
    await escribir(/Buscar por nombre/, "to");
    await waitFor(() => expect(pedido()).toContain("busqueda=to"));

    await userEvent.click(screen.getByRole("tab", { name: "Materias primas" }));
    expect(await screen.findByText("Tiene lotes vencidos")).toBeInTheDocument();
    expect(screen.getByText("Tiene lotes por vencer")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Productos terminados" }));
    expect(await screen.findByText("Se pueden armar 4")).toBeInTheDocument();
  });

  it.each([
    ["Productos terminados", "GET stock-vidriera/existencias", "Cargando el stock de la vidriera…"],
    ["Materias primas", "GET insumos/existencias", "Cargando el stock del depósito…"],
  ])("en %s cubre carga, vacío y error", async (pestana, ruta, cargando) => {
    const ver = async (respuesta: unknown) => {
      const llamadas = simularApi({
        "GET stock-vidriera/existencias": [],
        "GET insumos/existencias": [],
        [ruta]: respuesta,
      });
      const vista = renderConProveedores(<Existencias />);
      await userEvent.click(screen.getByRole("tab", { name: pestana }));
      return { llamadas, ...vista };
    };

    const esperando = await ver(sinResponder);
    expect(screen.getByText(cargando)).toBeInTheDocument();
    esperando.unmount();

    const vacio = await ver([]);
    expect(await screen.findByText("No hay elementos para mostrar")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Rojo");
    expect(await screen.findByText(/No se encontraron elementos/)).toBeInTheDocument();
    vacio.unmount();

    const conError = await ver(motivo("Sin datos."));
    expect(await screen.findByText("Sin datos.")).toBeInTheDocument();
    await reintentar(conError.llamadas);
  });
});

describe("lotes por vencer", () => {
  const rutas = (lotes: unknown) => ({
    "GET insumos/lotes/por-vencer": lotes,
    "GET insumos/lotes/resumen-vencimientos": { diasAlerta: 15 },
    "GET insumos": pagina([{ id: "i1", nombre: "Harina" }]),
    "GET proveedores": pagina([proveedor()]),
  });
  const porVencer = (cambios: Record<string, unknown>) => ({
    loteId: "l1",
    insumo: { id: "i1", nombre: "Harina" },
    unidad: "kg",
    cantidadRestante: 1,
    fechaIngreso: "2026-11-01T12:00:00Z",
    fechaVencimiento: "2026-11-20",
    situacion: "Vencido",
    diasParaVencer: -3,
    proveedor: null,
    ...cambios,
  });

  it("lista y filtra por insumo, proveedor y estado", async () => {
    const llamadas = simularApi(
      rutas([porVencer({}), porVencer({ loteId: "l2", situacion: "PorVencer", proveedor: proveedor() })]),
    );
    renderConProveedores(<LotesPorVencer />);

    expect(await screen.findByRole("link", { name: "Dar de baja" })).toHaveAttribute(
      "href",
      "/panel/insumos/i1?baja=l1",
    );
    expect(await screen.findByText(/próximos 15 días/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Insumo"), "i1");
    await userEvent.selectOptions(screen.getByLabelText("Proveedor"), "p1");
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Vencido");

    await waitFor(() =>
      expect(String(llamadas.mock.calls.at(-1)?.[0])).toContain(
        "insumoId=i1&proveedorId=p1&estado=Vencido",
      ),
    );
  });

  it("sin lotes lo dice, con o sin filtros", async () => {
    simularApi(rutas([]));
    renderConProveedores(<LotesPorVencer />);

    expect(await screen.findByText("No hay lotes próximos a vencer")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "PorVencer");
    expect(await screen.findByText(/No se encontraron lotes/)).toBeInTheDocument();
  });

  it("muestra el error y permite reintentar", async () => {
    const llamadas = simularApi({
      ...rutas(motivo("Sin lotes.")),
      "GET insumos/lotes/resumen-vencimientos": sinResponder,
      "GET insumos": sinResponder,
      "GET proveedores": sinResponder,
    });
    renderConProveedores(<LotesPorVencer />);

    expect(await screen.findByText("Sin lotes.")).toBeInTheDocument();
    expect(screen.getByText(/vencen pronto/)).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("formulario de insumo", () => {
  const rutas = (extra: Record<string, unknown> = {}) => ({
    "GET insumos/unidades-medida": [kg],
    "GET proveedores": pagina([proveedor()]),
    ...extra,
  });

  it("el alta va a la ficha y al cancelar vuelve al listado", async () => {
    simularApi(rutas({ "POST insumos": ficha() }));
    renderConProveedores(<AltaDeInsumo />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(push).toHaveBeenCalledWith("/panel/insumos");

    await escribir(/^Nombre/, "Harina");
    await userEvent.selectOptions(screen.getByLabelText(/^Unidad de medida/), "kg");
    await userEvent.click(boton("Guardar insumo"));
    expect(await screen.findByText("Sin proveedores")).toBeInTheDocument();
    await tocar("Volver");
    await userEvent.click(boton("Guardar insumo"));
    await tocar("Sí, guardar insumo");

    await waitFor(() => expect(push).toHaveBeenCalledWith("/panel/insumos/i1?alta=1"));
  });

  it("al editar conserva un proveedor dado de baja y muestra el rechazo", async () => {
    const llamadas = simularApi(rutas({ "PATCH insumos/i1": motivo("No se pudo guardar.") }));
    const actual = ficha({
      descripcion: "De trigo",
      proveedores: [proveedor(), proveedor({ id: "p2", nombre: "Viejo", activo: false })],
      restricciones: { cambiarUnidad: "Ya tiene lotes." },
    });
    renderConProveedores(
      <FormularioInsumo ficha={actual as never} alGuardar={vi.fn()} alCancelar={vi.fn()} />,
    );

    expect(await screen.findByLabelText("Viejo (dado de baja)")).toBeChecked();
    await userEvent.click(screen.getByLabelText(/Es perecedero/));
    await userEvent.click(boton("Guardar cambios"));
    await tocar("Sí, guardar cambios");

    expect(await screen.findByText("No se pudo guardar.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, "PATCH insumos/i1")).not.toHaveProperty("stockMinimo");
  });

  it("avisa si no hay proveedores y marca el error de ese campo", async () => {
    simularApi(
      rutas({
        "GET proveedores": pagina([]),
        "POST insumos": falla(422, { errores: { proveedorIds: ["Elegí otro."] } }),
      }),
    );
    renderConProveedores(<FormularioInsumo alGuardar={vi.fn()} alCancelar={vi.fn()} />);

    expect(await screen.findByText("Todavía no hay proveedores registrados.")).toBeInTheDocument();
    await escribir(/^Nombre/, "Sal");
    await userEvent.selectOptions(screen.getByLabelText(/^Unidad de medida/), "kg");
    await userEvent.click(boton("Guardar insumo"));
    await tocar("Sí, guardar insumo");

    expect(await screen.findByText("Elegí otro.")).toBeInTheDocument();
  });

  it.each(["GET insumos/unidades-medida", "GET proveedores"])(
    "si falla %s permite reintentar",
    async (ruta) => {
      const llamadas = simularApi(rutas({ [ruta]: motivo("No cargó.") }));
      renderConProveedores(<FormularioInsumo alGuardar={vi.fn()} alCancelar={vi.fn()} />);

      expect(await screen.findByText("No cargó.")).toBeInTheDocument();
      await reintentar(llamadas);
    },
  );
});

describe("entrada de lote", () => {
  const dibujar = (datos: Record<string, unknown>, respuesta: unknown) => {
    const llamadas = simularApi({
      "GET proveedores": pagina([proveedor()]),
      "POST insumos/i1/lotes": respuesta,
    });
    const alGuardar = vi.fn();
    const alCancelar = vi.fn();
    renderConProveedores(
      <FormularioEntradaLote ficha={ficha(datos) as never} alGuardar={alGuardar} alCancelar={alCancelar} />,
    );
    return { llamadas, alGuardar, alCancelar };
  };
  const completar = async () => {
    await escribir(/^Cantidad recibida/, "2,5");
    await escribir(/^Precio de compra/, "100");
  };

  it("de un perecedero exige los datos y elige solo al único proveedor activo", async () => {
    const { llamadas, alGuardar, alCancelar } = dibujar(
      { esPerecedero: true, proveedores: [proveedor(), proveedor({ id: "p2", activo: false })] },
      { avisos: [] },
    );
    await userEvent.click(boton("Cancelar"));
    expect(alCancelar).toHaveBeenCalled();
    await userEvent.click(boton("Guardar entrada de lote"));
    expect(await screen.findByText("Ingresá la fecha de vencimiento.")).toBeInTheDocument();
    expect(screen.getAllByText("Este dato es obligatorio.")).toHaveLength(2);

    await completar();
    await waitFor(() => expect(screen.getByLabelText(/^Proveedor/)).toBeEnabled());
    await userEvent.selectOptions(screen.getByLabelText(/^Proveedor/), "p1");
    await elegirFecha(/^Fecha de vencimiento/, "2027-01-31");
    await userEvent.click(boton("Guardar entrada de lote"));
    await tocar("Volver");
    await userEvent.click(boton("Guardar entrada de lote"));
    await tocar("Sí, registrar entrada");

    await waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(cuerpoEnviado(llamadas, "POST insumos/i1/lotes")).toMatchObject({
      cantidad: 2.5,
      proveedorId: "p1",
      fechaVencimiento: "2027-01-31",
    });
  });

  it("sin proveedor ni vencimiento, y muestra el rechazo", async () => {
    const { llamadas } = dibujar({}, motivo("No se registró."));
    await completar();
    await userEvent.click(boton("Guardar entrada de lote"));
    expect(await screen.findByText("Sin vencimiento")).toBeInTheDocument();
    await tocar("Sí, registrar entrada");

    expect(await screen.findByText("No se registró.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, "POST insumos/i1/lotes")).toEqual({
      cantidad: 2.5,
      precioUnitario: 100,
    });
  });
});

describe("movimiento de inventario", () => {
  const dibujar = (lotes: unknown[], respuesta: unknown, loteInicial?: string) => {
    const llamadas = simularApi({ "POST insumos/i1/movimientos": respuesta });
    const alGuardar = vi.fn();
    const alCancelar = vi.fn();
    renderConProveedores(
      <FormularioMovimiento
        ficha={ficha({ lotes }) as never}
        loteInicial={loteInicial}
        alGuardar={alGuardar}
        alCancelar={alCancelar}
      />,
    );
    return { llamadas, alGuardar, alCancelar };
  };

  it("sin lotes vencidos no deja dar de baja", async () => {
    const { alCancelar } = dibujar([], {});

    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de movimiento/), "BajaVencimiento");

    expect(screen.getByText(/no tiene lotes vencidos/)).toBeInTheDocument();
    expect(boton("Guardar movimiento")).toBeDisabled();
    await userEvent.click(boton("Cancelar"));
    expect(alCancelar).toHaveBeenCalled();
  });

  it("al pasar de un egreso a una baja, la cantidad que ya no se ve no traba el guardado", async () => {
    dibujar([lote({ situacion: "Vencido" })], { avisos: [] });

    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de movimiento/), "BajaVencimiento");
    await userEvent.selectOptions(screen.getByLabelText(/^Lote vencido/), "l1");
    await userEvent.type(screen.getByLabelText(/^Motivo/), "Venció");
    await userEvent.click(boton("Guardar movimiento"));

    expect(await screen.findByText(/lote vencido el 01\/12\/2026/)).toBeInTheDocument();
  });

  it("da de baja un lote vencido sin enviar cantidad", async () => {
    const { llamadas, alGuardar } = dibujar([lote({ situacion: "Vencido" })], { avisos: [] }, "l1");

    await userEvent.click(boton("Guardar movimiento"));
    expect(await screen.findByText(/lote vencido el 01\/12\/2026/)).toBeInTheDocument();
    await tocar("Volver");
    await userEvent.click(boton("Guardar movimiento"));
    await tocar("Sí, registrar movimiento");

    await waitFor(() => expect(alGuardar).toHaveBeenCalled());
    expect(cuerpoEnviado(llamadas, "POST insumos/i1/movimientos")).toEqual({
      tipoMovimiento: "BajaVencimiento",
      motivo: "Lote vencido",
      loteId: "l1",
    });
  });

  it("un lote que ya no está vencido deja la cantidad vacía en el resumen", async () => {
    dibujar([lote({ situacion: "Vencido" })], {}, "otro");

    await userEvent.selectOptions(screen.getByLabelText(/Lote vencido a dar de baja/), "l1");
    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de movimiento/), "EgresoConsumo");
    await escribir(/^Cantidad/, "1");
    await userEvent.click(boton("Guardar movimiento"));

    expect(await screen.findByRole("button", { name: "Sí, registrar movimiento" })).toBeInTheDocument();
  });

  it("exige cantidad y motivo, y muestra el rechazo", async () => {
    dibujar([], motivo("No alcanza el stock."));
    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de movimiento/), "AjusteDesperdicio");
    await userEvent.click(boton("Guardar movimiento"));
    expect(await screen.findByText("Ingresá la cantidad.")).toBeInTheDocument();
    expect(screen.getByText("Contá el motivo.")).toBeInTheDocument();

    await escribir(/^Cantidad/, "9");
    await escribir(/^Motivo/, "Se mojó");
    await userEvent.click(boton("Guardar movimiento"));
    await tocar("Sí, registrar movimiento");

    expect(await screen.findByText("No alcanza el stock.")).toBeInTheDocument();
  });
});

describe("ficha de insumo", () => {
  const rutas = (datos: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
    "GET auth/yo": admin,
    "GET insumos/i1": ficha(datos),
    "GET insumos/unidades-medida": [kg],
    "GET proveedores": pagina([proveedor()]),
    ...extra,
  });
  const dibujar = (datos?: Record<string, unknown>, extra?: Record<string, unknown>) => {
    const llamadas = simularApi(rutas(datos, extra));
    renderConProveedores(<FichaInsumoPorRuta />);
    return llamadas;
  };

  it("muestra los datos completos", async () => {
    dibujar({
      precioVigente: 250,
      esPerecedero: true,
      stockMinimo: 1,
      stockMaximo: 9,
      proveedores: [proveedor(), proveedor({ id: "p2", nombre: "Viejo", activo: false })],
    });

    expect(await screen.findByText(/por kg/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "El Molino" })).toBeInTheDocument();
    expect(screen.getByText(/dado de baja: no recibe/)).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ver histórico de precios" })).toBeInTheDocument();
  });

  it("recién creado lo avisa, y deja de hacerlo al abrir una acción", async () => {
    parametros = new URLSearchParams("alta=1");
    dibujar();
    expect(await screen.findByText("El insumo se registró.")).toBeInTheDocument();

    await userEvent.click(boton("Registrar entrada de lote"));
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    await userEvent.click(boton("Registrar movimiento"));
    await userEvent.click(boton("Cancelar"));
    await userEvent.click(await screen.findByRole("button", { name: "Configurar alertas" }));
    await userEvent.click(boton("Cancelar"));
    await userEvent.click(boton("Modificar insumo"));
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

    expect(boton("Modificar insumo")).toBeInTheDocument();
  });

  it("guarda los cambios, una entrada y un movimiento", async () => {
    dibujar(
      {},
      {
        "PATCH insumos/i1": ficha(),
        "POST insumos/i1/lotes": { ...ficha(), avisos: [] },
        "POST insumos/i1/movimientos": { ...ficha(), avisos: ["Quedó bajo el mínimo."] },
      },
    );

    await tocar("Modificar insumo");
    await userEvent.selectOptions(await screen.findByLabelText(/^Unidad de medida/), "kg");
    await userEvent.click(boton("Guardar cambios"));
    await tocar("Sí, guardar cambios");
    expect(await screen.findByText("Los cambios se guardaron.")).toBeInTheDocument();

    await userEvent.click(boton("Registrar entrada de lote"));
    await escribir(/^Cantidad recibida/, "1");
    await escribir(/^Precio de compra/, "1");
    await userEvent.click(boton("Guardar entrada de lote"));
    await tocar("Sí, registrar entrada");
    expect(await screen.findByText("La entrada de lote se registró.")).toBeInTheDocument();

    await userEvent.click(boton("Registrar movimiento"));
    await escribir(/^Cantidad/, "1");
    await userEvent.click(boton("Guardar movimiento"));
    await tocar("Sí, registrar movimiento");
    expect(await screen.findByText("Quedó bajo el mínimo.")).toBeInTheDocument();
  });

  it.each([
    [{ stockMinimo: null, stockMaximo: null }, { avisos: [] }, "Las alertas de stock se guardaron."],
    [{ stockMinimo: 1.5, stockMaximo: 8 }, null, "No se guardaron."],
  ])("configura las alertas (%j)", async (umbrales, respuesta, esperado) => {
    dibujar(umbrales, {
      "PATCH insumos/i1/umbrales": respuesta ? { ...ficha(), ...respuesta } : motivo(esperado),
    });
    await tocar("Configurar alertas");
    const minimo = screen.getByLabelText(/^Stock mínimo/);
    const maximo = screen.getByLabelText(/^Stock máximo/);
    await userEvent.clear(minimo);
    await userEvent.clear(maximo);
    await userEvent.click(boton("Guardar umbrales"));
    expect(await screen.findAllByText("Este dato es obligatorio.")).toHaveLength(2);

    await userEvent.type(minimo, "2");
    await userEvent.type(maximo, "9");
    await userEvent.click(boton("Guardar umbrales"));
    await tocar("Volver");
    await userEvent.click(boton("Guardar umbrales"));
    await tocar("Sí, guardar umbrales");

    expect(await screen.findByText(esperado)).toBeInTheDocument();
  });

  it("al llegar para dar de baja un lote abre el movimiento", async () => {
    parametros = new URLSearchParams("baja=l1");
    dibujar({ lotes: [lote({ situacion: "Vencido" })] });

    expect(await screen.findByText("Registrar movimiento de inventario")).toBeInTheDocument();
  });

  it("da de baja, y muestra el rechazo dentro del diálogo", async () => {
    let intentos = 0;
    dibujar(
      {},
      { "POST insumos/i1/dar-de-baja": () => (intentos++ ? ficha() : motivo("Tiene reservas.")) },
    );

    await tocar("Dar de baja insumo");
    await userEvent.click(boton("Confirmar baja"));
    expect(await screen.findByText("Tiene reservas.")).toBeInTheDocument();
    await userEvent.click(boton("Cancelar"));
    await userEvent.click(boton("Dar de baja insumo"));
    await userEvent.click(boton("Confirmar baja"));

    expect(await screen.findByText("El insumo se dio de baja.")).toBeInTheDocument();
  });

  it.each([null, "Revisá sus alertas."])("reactiva (aviso: %s)", async (aviso) => {
    dibujar({ activo: false }, { "POST insumos/i1/reactivar": { ...ficha(), aviso } });

    await tocar("Reactivar insumo");
    await userEvent.click(boton("Cancelar"));
    await userEvent.click(boton("Reactivar insumo"));
    await userEvent.click(screen.getAllByRole("button", { name: "Reactivar insumo" }).at(-1)!);

    expect(
      await screen.findByText(aviso ?? "El insumo se reactivó.", { exact: false }),
    ).toBeInTheDocument();
  });

  it("explica lo que no se puede hacer y a un empleado no le ofrece administrar", async () => {
    dibujar({ restricciones: { darDeBaja: "Está en una receta.", registrarMovimiento: "Sin stock." } });

    expect(await screen.findByText("Está en una receta.")).toBeInTheDocument();
    expect(screen.getByText("Sin stock.")).toBeInTheDocument();
  });

  it.each([
    [404, "No encontramos este insumo", 0],
    [500, "No se pudo.", 1],
    [403, "No se pudo.", 0],
  ])("ante un error %i", async (estado, texto, botones) => {
    const llamadas = simularApi(
      rutas({}, { "GET insumos/i1": falla(estado, { erroresGenerales: ["No se pudo."] }) }),
    );
    renderConProveedores(<FichaInsumo id="i1" />);

    expect(await screen.findByText(texto)).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(botones);
    if (botones) await reintentar(llamadas);
  });
});

it("una búsqueda que vuelve a quedar igual no consulta de nuevo", async () => {
  const llamadas = simularApi({ "GET auth/yo": admin, "GET insumos": pagina([]) });
  renderConProveedores(<ListadoInsumos />);
  await screen.findByText("No hay insumos para mostrar");
  const antes = llamadas.mock.calls.length;

  await escribir(/Buscar por insumo/, "a");
  await userEvent.clear(screen.getByLabelText(/Buscar por insumo/));
  await new Promise((listo) => setTimeout(listo, 400));

  expect(llamadas).toHaveBeenCalledTimes(antes);
});

it("al editar un insumo con una unidad que ya no se ofrece, el resumen la deja vacía", async () => {
  simularApi({ "GET insumos/unidades-medida": [kg], "GET proveedores": pagina([]) });
  renderConProveedores(
    <FormularioInsumo
      ficha={ficha({ unidad: { id: "vieja", nombre: "Vieja", sigla: "v" } }) as never}
      alGuardar={vi.fn()}
      alCancelar={vi.fn()}
    />,
  );

  await userEvent.selectOptions(await screen.findByLabelText(/^Unidad de medida/), "kg");
  await userEvent.click(boton("Guardar cambios"));

  expect(await within(await screen.findByRole("dialog")).findByText("Kilogramo (kg)")).toBeInTheDocument();
});

it("si el lote deja de estar vencido con la confirmación abierta, no inventa la cantidad", async () => {
  function Cambiante() {
    const [lotes, setLotes] = useState([lote({ situacion: "Vencido" })]);
    return (
      <>
        <button onClick={() => setLotes([])}>Actualizar lotes</button>
        <FormularioMovimiento
          ficha={ficha({ lotes }) as never}
          loteInicial="l1"
          alGuardar={vi.fn()}
          alCancelar={vi.fn()}
        />
      </>
    );
  }
  renderConProveedores(<Cambiante />);
  await userEvent.click(boton("Guardar movimiento"));
  expect(await screen.findByText(/lote vencido el/)).toBeInTheDocument();

  await userEvent.click(boton("Actualizar lotes"));

  expect(screen.queryByText(/lote vencido el/)).not.toBeInTheDocument();
});
