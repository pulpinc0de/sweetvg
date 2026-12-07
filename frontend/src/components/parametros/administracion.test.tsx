import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConsultaAuditoria } from "@/components/auditoria/ConsultaAuditoria";
import { ConfiguracionCampana } from "@/components/campana/ConfiguracionCampana";
import { PeriodosNoLaborables } from "@/components/periodos/PeriodosNoLaborables";
import { cuerpoEnviado, elegirFecha, falla, renderConProveedores, simularApi } from "@/test/utilidades";
import { CotizacionAutomatica } from "./CotizacionAutomatica";
import { ParametrosDelSistema } from "./ParametrosDelSistema";
import { PreciosDeCubiertas } from "./PreciosDeCubiertas";
import { SaboresYRellenos } from "./SaboresYRellenos";

afterEach(() => vi.unstubAllGlobals());

const motivo = (texto: string) => falla(500, { erroresGenerales: [texto] });
const rechazo = (errores: Record<string, string[]>) => falla(422, { errores });
const boton = (name: string | RegExp) => screen.getByRole("button", { name });
const tocar = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", { name }));
const escribir = (etiqueta: RegExp, texto: string) => userEvent.type(screen.getByLabelText(etiqueta), texto);
const reemplazar = async (etiqueta: RegExp, texto: string) => {
  await userEvent.clear(screen.getByLabelText(etiqueta));
  if (texto) await escribir(etiqueta, texto);
};
/** Las respuestas, una por llamada y en orden; la última se repite. */
const enOrden = (...respuestas: unknown[]) => {
  let llamada = 0;
  return () => respuestas[Math.min(llamada++, respuestas.length - 1)];
};

async function reintentar(llamadas: ReturnType<typeof simularApi>) {
  const antes = llamadas.mock.calls.length;
  await tocar("Intentar de nuevo");
  await waitFor(() => expect(llamadas.mock.calls.length).toBeGreaterThan(antes));
}

describe("precio por kilo de las cubiertas", () => {
  const precios = [
    { cubierta: "Crema", etiqueta: "Crema", precioPorKilo: 100.5 },
    { cubierta: "Pasta", etiqueta: "Pasta de azúcar", precioPorKilo: null },
  ];
  const lista = "GET productos/cubiertas";
  const cambio = "PATCH productos/cubiertas/Crema";

  it("deja reintentar si no se pueden cargar", async () => {
    const llamadas = simularApi({ [lista]: motivo("Sin precios.") });
    renderConProveedores(<PreciosDeCubiertas />);

    expect(await screen.findByText("Sin precios.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("cambia el precio, mostrando antes lo que se rechaza", async () => {
    const llamadas = simularApi({
      [lista]: precios,
      [cambio]: enOrden(
        rechazo({ precioPorKilo: ["Es muy bajo."] }),
        motivo("No se pudo."),
        [{ ...precios[0], precioPorKilo: 200 }, precios[1]],
      ),
    });
    renderConProveedores(<PreciosDeCubiertas />);
    const campo = /^Crema \(\$ por kilo\)/;
    expect(await screen.findByLabelText(campo)).toHaveValue("100,5");
    expect(screen.getByText("La cubierta de pasta de azúcar no está cargada en el catálogo.")).toBeInTheDocument();

    for (const invalido of ["", "abc", "0"]) {
      await reemplazar(campo, invalido);
      await tocar("Guardar");
      expect(screen.getByText("Ingresá un precio mayor a cero.")).toBeInTheDocument();
    }
    await reemplazar(campo, "200");
    await tocar("Guardar");
    await tocar("Volver");
    await tocar("Guardar");
    await tocar("Sí, cambiar precio");
    expect(await screen.findByText("Es muy bajo.")).toBeInTheDocument();
    await tocar("Guardar");
    await tocar("Sí, cambiar precio");
    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    await tocar("Guardar");
    await tocar("Sí, cambiar precio");

    expect(await screen.findByText("El precio se guardó.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, cambio)).toEqual({ precioPorKilo: 200 });
    await escribir(campo, "1");
    expect(screen.queryByText("El precio se guardó.")).not.toBeInTheDocument();
  });
});

describe("sabores, rellenos y su receta", () => {
  const opciones = [
    { id: "o1", tipo: "Sabor", nombre: "Coco", activo: true },
    { id: "o2", tipo: "Sabor", nombre: "Moka", activo: false },
  ];
  const kg = { id: "kg", sigla: "kg" };
  const receta = {
    opcion: opciones[0],
    insumos: [{ insumoId: "i1", cantidad: 0.5, unidadMedidaId: "kg" }],
    insumosDisponibles: [{ id: "i1", nombre: "Harina", unidad: kg, unidadesPermitidas: [kg] }],
  };
  const lista = "GET configuracion/opciones-torta";
  const rutas = (extra: Record<string, unknown> = {}) => ({
    [lista]: opciones,
    "GET recetas-torta": [
      { id: "o1", cantidadDeInsumos: 1 },
      { id: "o2", cantidadDeInsumos: 0 },
    ],
    "GET recetas-torta/o1": receta,
    ...extra,
  });

  it("deja reintentar la lista y avisa cuando un tipo no tiene opciones", async () => {
    const llamadas = simularApi(rutas({ [lista]: motivo("Sin opciones."), "GET recetas-torta": motivo("x") }));
    const conError = renderConProveedores(<SaboresYRellenos />);
    expect(await screen.findByText("Sin opciones.")).toBeInTheDocument();
    await reintentar(llamadas);
    conError.unmount();

    simularApi(rutas());
    renderConProveedores(<SaboresYRellenos />);
    expect(await screen.findByText("Todavía no hay opciones: agregá la primera.")).toBeInTheDocument();
    expect(screen.getByText("Sin receta")).toBeInTheDocument();
  });

  it("renombra, y muestra el rechazo del nombre o el general", async () => {
    const cambio = "PATCH configuracion/opciones-torta/o1";
    const llamadas = simularApi(
      rutas({
        [cambio]: enOrden(rechazo({ nombre: ["Ya existe."] }), motivo("No se pudo."), opciones[0]),
      }),
    );
    renderConProveedores(<SaboresYRellenos />);
    await tocar("Renombrar Coco");
    await tocar("Cancelar");
    await tocar("Renombrar Coco");
    await reemplazar(/^Nuevo nombre de Coco/, "Vainilla");
    const confirmar = async () => {
      await tocar("Guardar");
      await tocar("Sí, renombrar");
    };

    await confirmar();
    expect(await screen.findByText("Ya existe.")).toBeInTheDocument();
    await confirmar();
    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    await confirmar();

    await waitFor(() => expect(screen.queryByLabelText(/^Nuevo nombre/)).not.toBeInTheDocument());
    expect(cuerpoEnviado(llamadas, cambio)).toEqual({ nombre: "Vainilla" });
  });

  it("desactiva y reactiva, y avisa si no se puede", async () => {
    const llamadas = simularApi(
      rutas({
        "PATCH configuracion/opciones-torta/o1": motivo("Está en uso."),
        "PATCH configuracion/opciones-torta/o2": opciones[1],
      }),
    );
    renderConProveedores(<SaboresYRellenos />);

    await tocar("Desactivar Coco");
    await tocar("Sí, desactivar");
    expect(await screen.findByText("Está en uso.")).toBeInTheDocument();
    await tocar("Reactivar Moka");
    expect(screen.getByText("Vuelve a ofrecerse al pedir una torta.")).toBeInTheDocument();
    await tocar("Volver");
    await tocar("Reactivar Moka");
    await tocar("Sí, reactivar");

    await waitFor(() =>
      expect(cuerpoEnviado(llamadas, "PATCH configuracion/opciones-torta/o2")).toEqual({ activo: true }),
    );
  });

  it("agrega una opción, mostrando antes lo que se rechaza", async () => {
    simularApi(
      rutas({
        "POST configuracion/opciones-torta": enOrden(
          rechazo({ nombre: ["Ya existe."] }),
          motivo("No se pudo."),
          { id: "o3", tipo: "Relleno", nombre: "Frutilla", activo: true },
        ),
      }),
    );
    renderConProveedores(<SaboresYRellenos />);
    await screen.findByText("Coco");
    await escribir(/^Nuevo relleno/, "Frutilla");
    const agregar = async () => {
      await userEvent.type(screen.getByLabelText(/^Nuevo relleno/), "{Enter}");
      await tocar("Sí, agregar");
    };

    await userEvent.type(screen.getByLabelText(/^Nuevo relleno/), "{Enter}");
    await tocar("Volver");
    await agregar();
    expect(await screen.findByText("Ya existe.")).toBeInTheDocument();
    await agregar();
    expect(await screen.findByText("No se pudo.")).toBeInTheDocument();
    await agregar();

    expect(await screen.findByText("Se agregó Frutilla.")).toBeInTheDocument();
  });

  it("edita la receta por kilo", async () => {
    const guardar = "PUT recetas-torta/o1";
    const llamadas = simularApi(
      rutas({ [guardar]: enOrden(rechazo({ "insumos.0.cantidad": ["Es mucho."] }), motivo("No se pudo."), receta) }),
    );
    renderConProveedores(<SaboresYRellenos />);
    await tocar("Receta por kilo de Coco");
    const dialogo = await screen.findByRole("dialog", { name: "Receta por kilo: Coco" });
    expect(await within(dialogo).findByLabelText(/^Cantidad del insumo 1/)).toHaveValue("0,5");
    expect(within(dialogo).getByText(/con este sabor/)).toBeInTheDocument();

    await tocar("Quitar el insumo 1");
    expect(within(dialogo).getByText("Todavía no tiene insumos.")).toBeInTheDocument();
    await tocar("Agregar insumo");
    await userEvent.selectOptions(screen.getByLabelText(/^Insumo 1/), "i1");
    await userEvent.selectOptions(screen.getByLabelText(/^Insumo 1/), "");
    await userEvent.selectOptions(screen.getByLabelText(/^Insumo 1/), "i1");
    await userEvent.selectOptions(screen.getByLabelText(/^Unidad del insumo 1/), "kg");
    await tocar("Guardar receta");
    expect(await within(dialogo).findByText("Revisá los insumos marcados.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, guardar)).toEqual({
      insumos: [{ insumoId: "i1", cantidad: null, unidadMedidaId: "kg" }],
    });
    await escribir(/^Cantidad del insumo 1/, "2");
    await tocar("Agregar insumo");
    await tocar("Quitar el insumo 2");
    await tocar("Guardar receta");
    expect(await within(dialogo).findByText("No se pudo.")).toBeInTheDocument();
    await tocar("Guardar receta");

    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Receta/ })).not.toBeInTheDocument());
  });

  it("deja reintentar la receta y se puede cerrar", async () => {
    const llamadas = simularApi(rutas({ "GET recetas-torta/o1": motivo("Sin receta.") }));
    renderConProveedores(<SaboresYRellenos />);
    await tocar("Receta por kilo de Coco");

    expect(await screen.findByText("Sin receta.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("la receta de un relleno lo nombra como tal y se cierra al cancelar", async () => {
    simularApi(rutas({ "GET recetas-torta/o1": { ...receta, opcion: { ...opciones[0], tipo: "Relleno" } } }));
    renderConProveedores(<SaboresYRellenos />);
    await tocar("Receta por kilo de Coco");

    expect(await screen.findByText(/con este relleno/)).toBeInTheDocument();
    await tocar("Cancelar");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: /Receta/ })).not.toBeInTheDocument());
  });
});

describe("otros parámetros: casos particulares", () => {
  it("la cotización automática deja reintentar", async () => {
    const llamadas = simularApi({ "GET configuracion/cotizacion-automatica": motivo("Sin estado.") });
    renderConProveedores(<CotizacionAutomatica />);

    expect(await screen.findByText("Sin estado.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("desactiva el encargo automático, avisa si no se puede y deja arrepentirse", async () => {
    const llamadas = simularApi({
      "GET configuracion/cotizacion-automatica": { activa: true, encargoAutomatico: true },
      "PATCH configuracion/cotizacion-automatica": motivo("No se pudo cambiar."),
    });
    renderConProveedores(<CotizacionAutomatica />);
    await screen.findByText("Encargo automático");
    const [desactivarCotizacion, desactivarEncargo] = screen.getAllByRole("button", { name: "Desactivar" });

    await userEvent.click(desactivarEncargo);
    expect(await screen.findByText("No se pudo cambiar.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, "PATCH configuracion/cotizacion-automatica")).toEqual({
      encargoAutomatico: false,
    });
    await userEvent.click(desactivarCotizacion);
    await tocar("Cancelar");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("un parámetro sin unidad no la inventa", async () => {
    simularApi({
      "GET configuracion": [
        {
          clave: "limite",
          etiqueta: "Límite",
          descripcion: "Pedidos.",
          grupo: "Pedidos",
          valor: 1,
          unidad: null,
          minimo: 1,
          maximo: 5,
          entero: true,
          nota: null,
        },
      ],
    });
    renderConProveedores(<ParametrosDelSistema />);

    await screen.findByLabelText(/^Límite$/);
    await reemplazar(/^Límite$/, "2");
    await tocar("Guardar cambios");

    expect(within(screen.getByRole("dialog")).getByText("2")).toBeInTheDocument();
  });
});

describe("días no laborables: casos particulares", () => {
  const periodo = (cambios: Record<string, unknown> = {}) => ({
    id: "n1",
    fechaDesde: "2026-12-24",
    fechaHasta: "2026-12-24",
    motivo: "Nochebuena",
    terminado: false,
    restriccionEliminar: null,
    ...cambios,
  });
  const afectado = {
    id: "p1",
    numeroPedido: 4,
    tipoPedido: "Torta",
    cliente: "Ana",
    telefono: null,
    email: null,
    fechaEntregaComprometida: "2026-12-24T12:00:00Z",
    estado: "Señado",
  };
  const lista = "GET periodos-no-laborables";
  const alta = "POST periodos-no-laborables";
  const cargar = async () => {
    await elegirFecha(/^Desde/, "2026-12-24");
    await elegirFecha(/^Hasta/, "2026-12-24");
    await escribir(/^Motivo/, "Feriado");
    await tocar("Guardar período");
    await tocar("Sí, guardar período");
  };

  it("pide los datos y cuenta los pedidos afectados", async () => {
    simularApi({
      [lista]: [],
      [alta]: enOrden(
        { periodo: periodo(), pedidosAfectados: [] },
        { periodo: periodo(), pedidosAfectados: [afectado] },
        { periodo: periodo(), pedidosAfectados: [afectado, { ...afectado, id: "p2", telefono: "1" }] },
      ),
    });
    renderConProveedores(<PeriodosNoLaborables />);
    await tocar("Guardar período");
    expect(await screen.findAllByText("Este dato es obligatorio.")).toHaveLength(3);

    await cargar();
    expect(await screen.findByText(/No hay pedidos afectados/)).toBeInTheDocument();
    await cargar();

    expect(await screen.findByText(/^1 pedido activo se retira/)).toBeInTheDocument();
    expect(screen.getByText("Sin datos de contacto")).toBeInTheDocument();
    await cargar();
    expect(await screen.findByText(/^2 pedidos activos se retiran/)).toBeInTheDocument();
  });

  it("separa los anteriores y avisa si no se puede eliminar", async () => {
    simularApi({
      [lista]: [periodo(), periodo({ id: "n2", terminado: true, motivo: "Pasado" })],
      "DELETE periodos-no-laborables/n1": motivo("No se pudo eliminar."),
    });
    renderConProveedores(<PeriodosNoLaborables />);
    expect(await screen.findByText("Anteriores")).toBeInTheDocument();
    expect(screen.getByText("Terminado")).toBeInTheDocument();

    await tocar("Eliminar");
    const dialogo = screen.getByRole("dialog");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    await tocar("Eliminar");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Eliminar" }));

    expect(await screen.findByText("No se pudo eliminar.")).toBeInTheDocument();
  });

  it("sin períodos por venir lo dice, y deja reintentar la lista", async () => {
    simularApi({ [lista]: [periodo({ terminado: true })] });
    const soloAnteriores = renderConProveedores(<PeriodosNoLaborables />);
    expect(await screen.findByText("No hay períodos por venir.")).toBeInTheDocument();
    soloAnteriores.unmount();

    const llamadas = simularApi({ [lista]: motivo("Sin lista.") });
    renderConProveedores(<PeriodosNoLaborables />);
    expect(await screen.findByText("Sin lista.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});

describe("campaña de reactivación: casos particulares", () => {
  const regla = (segmento: string, etiqueta: string) => ({
    segmento,
    etiqueta,
    porcentajePrincipal: 10,
    porcentajePrueba: 15,
  });
  const configuracion = (cambios: Record<string, unknown> = {}) => ({
    umbralInactividadDias: 60,
    diasSeguimiento: 30,
    diaEjecucion: 1,
    horaEjecucion: "09:00",
    plantillaCorreo: "Hola.",
    plantillaCorreoSinCompras: "Animate.",
    comprasClienteFrecuente: 3,
    diasRecordatorioCupon: 5,
    reglas: [regla("SinCompras", "Nunca compró"), regla("Ocasional", "Ocasional"), regla("Frecuente", "Frecuente")],
    activa: true,
    proximaEjecucion: null,
    variables: { inactivos: ["nombre"], sinCompras: ["nombre"] },
    ultimasEjecuciones: [],
    ...cambios,
  });
  const ruta = "GET campana-reactivacion";
  const destinatarios = (total: number) => ({ total, frecuentes: total, ocasionales: 0, sinCompras: 0 });

  it("deja reintentar si no se puede cargar", async () => {
    const llamadas = simularApi({ [ruta]: motivo("Sin campaña.") });
    renderConProveedores(<ConfiguracionCampana />);

    expect(await screen.findByText("Sin campaña.")).toBeInTheDocument();
    await reintentar(llamadas);
  });

  it("valida los números y resume los cambios de una campaña que se activa", async () => {
    simularApi({ [ruta]: configuracion({ activa: false }) });
    renderConProveedores(<ConfiguracionCampana />);
    await screen.findByText("Campaña desactivada");
    await reemplazar(/^Días sin compras/, "x");
    await reemplazar(/^Cliente frecuente desde/, "x");
    await reemplazar(/^Porcentaje principal \(ocasional\)/, "x");
    await tocar("Guardar configuración");
    expect(await screen.findByText("Escribí una cantidad entera de días.")).toBeInTheDocument();
    expect(screen.getByText("Escribí una cantidad entera de compras.")).toBeInTheDocument();
    expect(screen.getByText("Escribí un porcentaje, por ejemplo 10 o 12,5.")).toBeInTheDocument();

    await reemplazar(/^Días sin compras/, "60");
    await reemplazar(/^Cliente frecuente desde/, "3");
    await reemplazar(/^Porcentaje principal \(ocasional\)/, "15");
    await reemplazar(/^Para quien hace tiempo no compra/, "Otro mensaje.");
    await userEvent.click(screen.getByRole("checkbox", { name: /Campaña activa/ }));
    await tocar("Guardar configuración");

    const dialogo = await screen.findByRole("dialog", { name: /Guardar la configuración/ });
    expect(within(dialogo).getByText("15%, sin prueba")).toBeInTheDocument();
    expect(within(dialogo).getByText("Modificado")).toBeInTheDocument();
    expect(within(dialogo).getByText("Activa")).toBeInTheDocument();
    await tocar("Volver");
  });

  it("al desactivarla lo muestra en el resumen", async () => {
    simularApi({ [ruta]: configuracion() });
    renderConProveedores(<ConfiguracionCampana />);
    await userEvent.click(await screen.findByRole("checkbox", { name: /Campaña activa/ }));
    await tocar("Guardar configuración");

    const dialogo = await screen.findByRole("dialog", { name: /Guardar la configuración/ });
    expect(within(dialogo).getByText("Inactiva")).toBeInTheDocument();
  });

  it("previsualiza el correo de quien nunca compró y avisa si no se puede", async () => {
    const llamadas = simularApi({
      [ruta]: configuracion(),
      "POST campana-reactivacion/vista-previa": motivo("Sin vista."),
    });
    renderConProveedores(<ConfiguracionCampana />);
    await screen.findByText("Campaña activa");

    await userEvent.click(screen.getAllByRole("button", { name: "Previsualizar este correo" })[1]);

    expect(await screen.findByText("Sin vista.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, "POST campana-reactivacion/vista-previa")).toEqual({
      tipo: "SinCompras",
      plantilla: "Animate.",
    });
    await tocar("Cerrar");
  });

  it("lista las últimas ejecuciones y ejecuta ahora", async () => {
    const llamadas = simularApi({
      [ruta]: configuracion({
        ultimasEjecuciones: [
          {
            id: "e1",
            fechaEjecucion: "2026-12-01T12:00:00Z",
            umbralAplicadoDias: 60,
            contactados: 4,
            reactivados: 1,
          },
        ],
      }),
      "GET campana-reactivacion/destinatarios": enOrden(destinatarios(0), destinatarios(1)),
      "POST campana-reactivacion/ejecutar": enOrden(motivo("No se pudo enviar."), {
        mensaje: "Falló un correo.",
        fallidos: ["a@b.com"],
      }),
    });
    renderConProveedores(<ConfiguracionCampana />);
    expect(await screen.findByText("60 días")).toBeInTheDocument();

    await tocar("Ejecutar ahora");
    expect(await screen.findByText(/ningún cliente cumple las condiciones/)).toBeInTheDocument();
    await tocar("Cancelar");
    await tocar("Ejecutar ahora");
    expect(await screen.findByText("cliente:", { exact: false })).toBeInTheDocument();
    await tocar("Sí, ejecutar");
    expect(await screen.findByText("No se pudo enviar.")).toBeInTheDocument();
    await tocar("Ejecutar ahora");
    await waitFor(() => expect(boton("Sí, ejecutar")).toBeEnabled());
    await tocar("Sí, ejecutar");

    expect(await screen.findByText("Falló un correo.")).toBeInTheDocument();
    expect(llamadas).toHaveBeenCalled();
  });

  it("si no se pueden contar los destinatarios, lo dice", async () => {
    simularApi({ [ruta]: configuracion(), "GET campana-reactivacion/destinatarios": motivo("Sin cuenta.") });
    renderConProveedores(<ConfiguracionCampana />);
    await tocar("Ejecutar ahora");

    expect(await screen.findByText("Sin cuenta.")).toBeInTheDocument();
  });
});

describe("auditoría: casos particulares", () => {
  const accion = {
    id: "a1",
    fechaHora: "2026-12-01T12:00:00Z",
    usuario: "Sistema",
    tipoEtiqueta: "Alta",
    entidadEtiqueta: "Pedido",
    registro: null,
  };
  const listado = (items: unknown[], total = items.length) => ({
    filtros: { desde: "2026-11-01", hasta: "2026-12-01" },
    items,
    total,
    pagina: 1,
    limite: 1,
  });
  const opciones = {
    usuarios: [{ valor: "u1", etiqueta: "Vane" }],
    tipos: [{ valor: "Alta", etiqueta: "Alta" }],
    entidades: [{ valor: "Pedido", etiqueta: "Pedido" }],
  };
  const lista = "GET auditoria";
  const rutas = (extra: Record<string, unknown> = {}) => ({
    [lista]: listado([accion], 2),
    "GET auditoria/opciones": opciones,
    "GET auditoria/a1": { ...accion, direccionIP: null, detalle: [] },
    ...extra,
  });

  it("filtra por todos los criterios, pagina y quita los filtros", async () => {
    const llamadas = simularApi(rutas());
    renderConProveedores(<ConsultaAuditoria />);
    await screen.findByRole("table");
    const direcciones = () => llamadas.mock.calls.map(([url]) => String(url)).join(" ");

    await elegirFecha(/^Desde/, "2026-11-01");
    await elegirFecha(/^Hasta/, "2026-11-30");
    await userEvent.selectOptions(screen.getByLabelText(/^Usuario/), "u1");
    await userEvent.selectOptions(screen.getByLabelText(/^Tipo de acción/), "Alta");
    await userEvent.selectOptions(screen.getByLabelText(/^Entidad/), "Pedido");
    await escribir(/^Número de registro/, "abc");
    await tocar("Buscar");
    await waitFor(() => expect(direcciones()).toContain("registro=abc"));
    await tocar(/Siguiente/);
    await waitFor(() => expect(direcciones()).toContain("pagina=2"));
    await tocar("Quitar filtros");

    expect(screen.getByLabelText(/^Número de registro/)).toHaveValue("");
  });

  it("muestra el detalle de una acción sin cambios ni IP", async () => {
    simularApi(rutas());
    renderConProveedores(<ConsultaAuditoria />);
    await tocar(/^Ver el detalle/);

    const dialogo = screen.getByRole("dialog");
    expect(await within(dialogo).findByText("No registrada")).toBeInTheDocument();
    expect(within(dialogo).getByText("Esta acción no cambió datos.")).toBeInTheDocument();
    await tocar("Cerrar");
  });

  it("muestra los valores vacíos y los datos protegidos, y deja reintentar el detalle", async () => {
    const llamadas = simularApi(
      rutas({
        "GET auditoria/a1": enOrden(motivo("Sin detalle."), {
          ...accion,
          registro: "12345678-aaaa",
          direccionIP: "1.2.3.4",
          detalle: [
            { campo: "clave", protegido: true },
            { campo: "nota", protegido: false, valorAnterior: null, valorNuevo: null },
          ],
        }),
      }),
    );
    renderConProveedores(<ConsultaAuditoria />);
    await tocar(/^Ver el detalle/);
    expect(await screen.findByText("Sin detalle.")).toBeInTheDocument();
    await reintentar(llamadas);

    expect(await screen.findByText("Cambió (dato protegido)")).toBeInTheDocument();
  });

  it("distingue sin acciones, sin coincidencias, filtros rechazados y error", async () => {
    simularApi(rutas({ [lista]: listado([]) }));
    const vacia = renderConProveedores(<ConsultaAuditoria />);
    expect(await screen.findByText("No hay acciones registradas.")).toBeInTheDocument();
    await escribir(/^Número de registro/, "zz");
    await tocar("Buscar");
    expect(await screen.findByText("No se encontraron acciones con esos criterios.")).toBeInTheDocument();
    vacia.unmount();

    simularApi(
      rutas({
        [lista]: rechazo({
          desde: ["Mal desde."],
          hasta: ["Mal hasta."],
          usuarioId: ["Mal usuario."],
          tipo: ["Mal tipo."],
          entidad: ["Mal entidad."],
          registro: ["Mal registro."],
        }),
        "GET auditoria/opciones": motivo("x"),
      }),
    );
    const rechazada = renderConProveedores(<ConsultaAuditoria />);
    expect(await screen.findByText("Mal registro.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
    rechazada.unmount();

    const llamadas = simularApi(rutas({ [lista]: motivo("Sin auditoría.") }));
    renderConProveedores(<ConsultaAuditoria />);
    expect(await screen.findByText("Sin auditoría.")).toBeInTheDocument();
    await reintentar(llamadas);
  });
});
