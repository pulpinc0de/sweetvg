import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cuerpoEnviado, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { AltaDeCliente } from "./AltaDeCliente";
import { FichaCliente, FichaPorRuta } from "./FichaCliente";
import { FormularioCliente } from "./FormularioCliente";
import { BuscadorDeClientes, ListadoClientes } from "./ListadoClientes";

const push = vi.hoisted(() => vi.fn());
let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => ({ id: "c1" }),
  useSearchParams: () => parametros,
}));

const ficha = (cambios: Record<string, unknown> = {}) => ({
  id: "c1",
  nombre: "Rocío",
  apellido: "Benítez",
  telefono: "3751401234",
  email: null,
  estado: "Activo",
  notaInterna: null,
  fechaRegistro: "2026-03-05",
  canalAlta: "Online",
  fechaUltimaCompra: null,
  tieneCuentaOnline: true,
  restricciones: { modificar: null, cambiarEmail: null, darDeBaja: null, reactivar: null },
  ...cambios,
});
const pagina = (items: unknown[], total = items.length, limite = 15) => ({ items, total, pagina: 1, limite });
const admin = { id: "u1", nombre: "Vane", rol: "Administrador" };
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });

beforeEach(() => {
  parametros = new URLSearchParams();
  push.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

async function completar() {
  await userEvent.type(screen.getByLabelText(/^Nombre/), "Rocío");
  await userEvent.type(screen.getByLabelText(/^Apellido/), "Benítez");
  await userEvent.type(screen.getByLabelText(/^Teléfono/), "3751401234");
}
async function registrar() {
  await completar();
  await userEvent.click(boton("Registrar cliente"));
  await userEvent.click(await screen.findByRole("button", { name: "Sí, registrar" }));
}

describe("listado de clientes", () => {
  it("lista, filtra, busca y pagina", async () => {
    const llamadas = simularApi({
      "GET clientes": pagina([ficha(), ficha({ id: "c2", nombre: "Ana", estado: "Inactivo" })], 30, 0),
    });
    renderConProveedores(<ListadoClientes />);
    const pedido = () => String(llamadas.mock.calls.at(-1)?.[0]);

    expect(await screen.findByRole("link", { name: "Benítez, Rocío" })).toBeInTheDocument();
    expect(screen.getByText("Dado de baja")).toBeInTheDocument();

    await userEvent.click(boton("Siguiente"));
    await waitFor(() => expect(pedido()).toContain("pagina=2"));
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "Inactivo");
    await waitFor(() => expect(pedido()).toContain("estado=Inactivo"));
    await userEvent.type(screen.getByLabelText(/Buscar por nombre/), "ro");
    await waitFor(() => expect(pedido()).toContain("busqueda=ro"));
  });

  it("para elegir uno muestra solo activos, con un botón", async () => {
    const alElegir = vi.fn();
    const llamadas = simularApi({ "GET clientes": pagina([ficha()]) });
    renderConProveedores(<BuscadorDeClientes alElegir={alElegir} />);

    await userEvent.click(await screen.findByRole("button", { name: "Elegir" }));

    expect(alElegir).toHaveBeenCalled();
    expect(String(llamadas.mock.calls[0][0])).toContain("estado=Activo");
  });

  it("sin clientes invita a registrar", async () => {
    simularApi({ "GET clientes": pagina([]) });
    renderConProveedores(<ListadoClientes />);

    expect(await screen.findByText("Todavía no hay clientes")).toBeInTheDocument();
  });

  it("sin coincidencias lo explica", async () => {
    simularApi({ "GET clientes": pagina([]) });
    renderConProveedores(<BuscadorDeClientes accionSinResultados={<p>Otra acción</p>} />);

    await userEvent.type(screen.getByLabelText(/Buscar por nombre/), "zz");

    expect(await screen.findByText("No se encontraron clientes")).toBeInTheDocument();
    expect(screen.getByText("Otra acción")).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i ofrece reintentar solo si sirve", async (estado, botones) => {
    const llamadas = simularApi({ "GET clientes": falla(estado, { erroresGenerales: ["No se pudo."] }) });
    renderConProveedores(<BuscadorDeClientes />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(botones);
    if (botones) {
      await userEvent.click(boton("Intentar de nuevo"));
      await waitFor(() => expect(llamadas).toHaveBeenCalledTimes(2));
    }
  });
});

describe("alta de cliente", () => {
  it("al registrar va a la ficha y al cancelar vuelve al listado", async () => {
    simularApi({ "POST clientes": ficha() });
    renderConProveedores(<AltaDeCliente />);

    await userEvent.click(boton("Cancelar"));
    expect(push).toHaveBeenCalledWith("/panel/clientes");

    await registrar();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/panel/clientes/c1?alta=1"));
  });

  const duplicado = () =>
    falla(409, { codigo: "POSIBLE_DUPLICADO", erroresGenerales: ["Ya hay alguien así."] });
  const coincidencias = [
    ficha({ telefono: null, canalAlta: "Presencial", tieneCuentaOnline: false }),
    ficha({ id: "c2" }),
  ];

  it("se puede elegir al que ya existe o corregir los datos", async () => {
    simularApi({ "POST clientes": duplicado, "GET clientes/coincidencias": coincidencias });
    renderConProveedores(<AltaDeCliente />);
    await registrar();

    await userEvent.click(await screen.findByRole("button", { name: /teléfono sin teléfono/ }));
    expect(push).toHaveBeenCalledWith("/panel/clientes/c1");

    await userEvent.click(boton("Corregir los datos"));
    expect(screen.queryByText("¿Es alguno de estos clientes?")).not.toBeInTheDocument();
  });

  it("si falla la búsqueda de coincidencias lo muestra", async () => {
    simularApi({ "POST clientes": duplicado, "GET clientes/coincidencias": motivo("No pude buscar.") });
    renderConProveedores(<AltaDeCliente />);

    await registrar();

    expect(await screen.findByText("No pude buscar.")).toBeInTheDocument();
  });

  it("si falla el registro confirmado vuelve al formulario", async () => {
    let intentos = 0;
    simularApi({
      "POST clientes": () => (intentos++ ? motivo("Falló al registrar.") : duplicado()),
      "GET clientes/coincidencias": coincidencias,
    });
    renderConProveedores(<FormularioCliente alGuardar={vi.fn()} alCancelar={vi.fn()} />);
    await registrar();

    await userEvent.click(await screen.findByRole("button", { name: "Es otra persona, registrar igual" }));

    expect(await screen.findByText("Falló al registrar.")).toBeInTheDocument();
  });
});

describe("ficha del cliente", () => {
  const rutas = (cambios: Record<string, unknown> = {}) => ({
    "GET auth/yo": admin,
    "GET clientes/c1": ficha(),
    "GET clientes/c1/historial": [],
    ...cambios,
  });

  it("se edita y se guarda", async () => {
    const llamadas = simularApi(rutas({ "PATCH clientes/c1": ficha() }));
    renderConProveedores(<FichaPorRuta />);

    await userEvent.click(await screen.findByRole("button", { name: "Editar datos" }));
    await userEvent.click(boton("Cancelar"));
    await userEvent.click(boton("Editar datos"));
    await userEvent.type(screen.getByLabelText(/^Nota interna/), "VIP");
    await userEvent.click(boton("Guardar cambios"));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByText("Los cambios se guardaron.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, "PATCH clientes/c1")).toMatchObject({ notaInterna: "VIP" });
  });

  it("al editar muestra el motivo si el servidor lo rechaza", async () => {
    simularApi(rutas({ "PATCH clientes/c1": motivo("No se guardó.") }));
    renderConProveedores(<FichaCliente id="c1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Editar datos" }));
    await userEvent.click(boton("Guardar cambios"));
    await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

    expect(await screen.findByText("No se guardó.")).toBeInTheDocument();
  });

  it("explica por qué no se puede modificar", async () => {
    simularApi(
      rutas({
        "GET clientes/c1": ficha({
          restricciones: { modificar: "Está dado de baja.", cambiarEmail: null, darDeBaja: null },
        }),
      }),
    );
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByText("Está dado de baja.")).toBeInTheDocument();
  });

  it("reactiva a un cliente dado de baja", async () => {
    simularApi(
      rutas({
        "GET clientes/c1": ficha({ estado: "Inactivo" }),
        "POST clientes/c1/reactivar": ficha(),
      }),
    );
    renderConProveedores(<FichaCliente id="c1" />);

    await userEvent.click(await screen.findByRole("button", { name: "Reactivar cliente" }));
    await userEvent.click(screen.getAllByRole("button", { name: "Reactivar cliente" }).at(-1)!);

    expect(await screen.findByText("El cliente se reactivó.")).toBeInTheDocument();
  });

  it("un cliente que no existe lo dice", async () => {
    simularApi(rutas({ "GET clientes/c1": falla(404) }));
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByText("No encontramos a este cliente")).toBeInTheDocument();
  });

  it.each([
    [500, 1],
    [403, 0],
  ])("ante un error %i ofrece reintentar solo si sirve", async (estado, botones) => {
    const llamadas = simularApi(
      rutas({ "GET clientes/c1": falla(estado, { erroresGenerales: ["No se pudo."] }) }),
    );
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Intentar de nuevo" })).toHaveLength(botones);
    if (botones) {
      const antes = llamadas.mock.calls.length;
      await userEvent.click(boton("Intentar de nuevo"));
      await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
    }
  });

  it("muestra las compras con su detalle", async () => {
    const movimiento = {
      id: "v1",
      numero: 7,
      fecha: "2026-11-01T12:00:00Z",
      montoTotal: 100,
      estadoEtiqueta: "Pagada",
    };
    simularApi(
      rutas({
        "GET clientes/c1/historial": [
          {
            ...movimiento,
            tipo: "Venta",
            tipoEtiqueta: "Venta",
            productos: [{ nombre: "Budín", cantidad: 2, subtotal: 100 }],
          },
        ],
      }),
    );
    renderConProveedores(<FichaCliente id="c1" />);

    expect(await screen.findByText("Venta N° 7")).toBeInTheDocument();
    expect(screen.getByText(/2 × Budín/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Venta N° 7/ })).not.toBeInTheDocument();
  });

  it("avisa si no pudo traer el historial y permite reintentar", async () => {
    const llamadas = simularApi(rutas({ "GET clientes/c1/historial": motivo("Sin historial.") }));
    renderConProveedores(<FichaCliente id="c1" />);
    await screen.findByText("Sin historial.");
    const antes = llamadas.mock.calls.length;

    await userEvent.click(boton("Intentar de nuevo"));

    await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
  });

  it("mientras carga lo avisa", () => {
    simularApi(rutas({ "GET clientes/c1": sinResponder }));
    renderConProveedores(<FichaCliente id="c1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando la ficha");
  });
});

it("desde el alta avisa que se registró, y deja de avisarlo al guardar cambios", async () => {
  parametros = new URLSearchParams("alta=1");
  simularApi({
    "GET auth/yo": admin,
    "GET clientes/c1": ficha({ telefono: null }),
    "GET clientes/c1/historial": [],
    "PATCH clientes/c1": ficha(),
  });
  renderConProveedores(<FichaCliente id="c1" />);
  expect(await screen.findByText("El cliente se registró.")).toBeInTheDocument();

  await userEvent.click(boton("Editar datos"));
  await userEvent.type(screen.getByLabelText(/^Teléfono/), "3751000000");
  await userEvent.click(boton("Guardar cambios"));
  await userEvent.click(await screen.findByRole("button", { name: "Sí, guardar cambios" }));

  expect(await screen.findByText("Los cambios se guardaron.")).toBeInTheDocument();
  expect(screen.queryByText("El cliente se registró.")).not.toBeInTheDocument();
});
