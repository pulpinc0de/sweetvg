import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { DetalleDeSolicitudNegocio } from "./DetalleDeSolicitudNegocio";

const detalle = (cambios = {}) => ({
  id: "s1",
  numeroSolicitud: 7,
  cliente: "Ana Pérez",
  tipoPedido: "Torta",
  tipoPedidoEtiqueta: "Torta personalizada",
  fechaSolicitud: "2026-11-10T13:00:00.000Z",
  fechaRetiroSolicitada: "2026-12-10T12:30:00.000Z",
  fechaLimiteRespuesta: "2026-11-12T13:00:00.000Z",
  minutosParaResponder: 2880,
  estado: "Pendiente",
  contacto: { telefono: "3751 555555", email: "ana@correo.com" },
  cubierta: "Crema",
  tematica: "Cumpleaños de Sofi",
  dedicatoria: "Feliz cumple",
  pisos: [
    {
      numeroPiso: 1,
      forma: "Redonda",
      tamano: "Mediano",
      pesoKg: 2,
      porciones: 20,
      sabor: "Chocolate",
      relleno: "Dulce de leche",
    },
  ],
  items: [],
  imagenes: [],
  pesoTotalKg: 2,
  porcionesTotales: 20,
  precioBaseTorta: 30000,
  subtotalMesaDulce: null,
  requiereEstimacion: true,
  valorHora: 4000,
  porcentajeSena: 50,
  puedeProcesarse: true,
  motivoNoProcesable: null,
  ...cambios,
});

const presupuesto = (cambios = {}) => ({
  precioBaseTorta: 30000,
  subtotalMesaDulce: null,
  costoDiseno: 0,
  montoInsumosEspeciales: 0,
  horasManoObra: 2,
  valorHora: 4000,
  porcentajeSena: 50,
  manoObra: 8000,
  subtotalEstimacion: 8000,
  totalTorta: 38000,
  totalMesaDulce: 0,
  total: 38000,
  sena: 19000,
  saldo: 19000,
  ...cambios,
});

const confirmada = (cambios = {}) => ({
  pedidoId: "p1",
  numeroPedido: 21,
  total: 38000,
  montoSena: 19000,
  fechaLimiteSena: "2026-11-13T12:00:00.000Z",
  correoEnviado: true,
  ...cambios,
});

const respuesta = (cuerpo: unknown) => ({ status: 200, cuerpo });
const faltanHoras = () =>
  errorDelServidor(422, {
    errores: { horasManoObra: ["Indicá las horas de trabajo: tienen que ser mayores a cero."] },
  });

afterEach(() => vi.unstubAllGlobals());

async function cargarHoras(horas = "2") {
  const campo = await screen.findByLabelText(/Horas de trabajo/);
  await userEvent.type(campo, horas);
}

/** Deja la pantalla con las horas cargadas y el presupuesto ya calculado. */
async function conPresupuesto() {
  await cargarHoras("2");
  await screen.findByText("Seña (50%)");
}

describe("DetalleDeSolicitudNegocio", () => {
  it("muestra la carga y después lo que pidió el cliente", async () => {
    simularRespuestas(respuesta(detalle()), faltanHoras());
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Buscando la solicitud");
    expect(await screen.findByRole("heading", { name: "Solicitud N° 7" })).toBeInTheDocument();
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText(/3751 555555/)).toBeInTheDocument();
    expect(screen.getByText("Cumpleaños de Sofi")).toBeInTheDocument();
    expect(screen.getByText("Chocolate · Dulce de leche")).toBeInTheDocument();
    expect(screen.getByText("10/12/2026 09:30 hs")).toBeInTheDocument();
  });

  it("sin horas todavía no hay precio ni se puede confirmar", async () => {
    simularRespuestas(respuesta(detalle()), faltanHoras());
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);

    expect(await screen.findByText("Completá las horas de trabajo para ver el precio.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar solicitud" })).toBeDisabled();
  });

  it("al cargar las horas muestra el presupuesto que calcula el servidor", async () => {
    const simulado = simularRespuestas(respuesta(detalle()), faltanHoras(), respuesta(presupuesto()));
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);

    await conPresupuesto();

    expect(screen.getByText(/Mano de obra \(2 h/)).toBeInTheDocument();
    expect(screen.getByText(/38\.000/, { selector: "dd" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar solicitud" })).toBeEnabled();
    const consulta = simulado.mock.calls[2];
    expect(consulta[0]).toBe("/api/gestion-solicitudes/s1/presupuesto");
    expect(JSON.parse(consulta[1].body)).toEqual({ horasManoObra: 2 });
  });

  it("si el servidor avisa algo general (por ejemplo, falta el valor de la hora), lo muestra", async () => {
    simularRespuestas(
      respuesta(detalle()),
      errorDelServidor(409, {
        codigo: "REGLA_DE_NEGOCIO",
        erroresGenerales: ["Todavía no está cargado el valor de la hora de trabajo."],
      }),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("valor de la hora de trabajo");
  });

  it("pide confirmación con el total y la seña y recién entonces confirma", async () => {
    const simulado = simularRespuestas(
      respuesta(detalle()),
      faltanHoras(),
      respuesta(presupuesto()),
      respuesta(confirmada()),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);
    await conPresupuesto();
    await userEvent.type(screen.getByLabelText(/Mensaje para el cliente/), "Gracias por elegirnos");

    await userEvent.click(screen.getByRole("button", { name: "Confirmar solicitud" }));
    const dialogo = await screen.findByRole("dialog");
    expect(within(dialogo).getByText(/38\.000/)).toBeInTheDocument();
    expect(within(dialogo).getByText(/La seña no se reintegra/)).toBeInTheDocument();
    // Todavía no se confirmó nada.
    expect(simulado).toHaveBeenCalledTimes(3);

    await userEvent.click(within(dialogo).getByRole("button", { name: "Sí, confirmar" }));

    expect(await screen.findByRole("heading", { name: "Solicitud confirmada" })).toBeInTheDocument();
    expect(screen.getByText("Se creó el pedido N° 21.")).toBeInTheDocument();
    expect(screen.getByText("13/11/2026 09:00 hs")).toBeInTheDocument();
    const confirmacion = simulado.mock.calls[3];
    expect(confirmacion[0]).toBe("/api/gestion-solicitudes/s1/confirmar");
    expect(JSON.parse(confirmacion[1].body)).toEqual({
      horasManoObra: 2,
      notaParaCliente: "Gracias por elegirnos",
    });
  });

  it("si no se pudo mandar el correo, lo avisa", async () => {
    simularRespuestas(
      respuesta(detalle()),
      faltanHoras(),
      respuesta(presupuesto()),
      respuesta(confirmada({ correoEnviado: false })),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);
    await conPresupuesto();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar solicitud" }));

    await userEvent.click(await screen.findByRole("button", { name: "Sí, confirmar" }));

    expect(await screen.findByText(/No pudimos enviarle el correo al cliente/)).toBeInTheDocument();
  });

  it("si el servidor rechaza la confirmación, cierra el diálogo y muestra el error junto al campo", async () => {
    simularRespuestas(
      respuesta(detalle()),
      faltanHoras(),
      respuesta(presupuesto()),
      errorDelServidor(422, {
        errores: {
          descripcionInsumosEspeciales: ["Describí los insumos especiales que estás cobrando."],
        },
      }),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);
    await conPresupuesto();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar solicitud" }));

    await userEvent.click(await screen.findByRole("button", { name: "Sí, confirmar" }));

    expect(
      await screen.findByText("Describí los insumos especiales que estás cobrando."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Solicitud confirmada" })).not.toBeInTheDocument();
  });

  it("un valor que no es número se señala junto al campo", async () => {
    simularRespuestas(
      respuesta(detalle()),
      faltanHoras(),
      respuesta(presupuesto()),
      respuesta(presupuesto()),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);
    await conPresupuesto();
    await userEvent.type(screen.getByLabelText(/Costo del diseño/), "mucho");
    // Mientras se vuelve a calcular el precio no se puede confirmar.
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Confirmar solicitud" })).toBeEnabled());

    await userEvent.click(screen.getByRole("button", { name: "Confirmar solicitud" }));

    expect(await screen.findByText("Ingresá un número.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("rechazar pide el motivo, avisa al servidor y muestra el resultado", async () => {
    const simulado = simularRespuestas(
      respuesta(detalle()),
      faltanHoras(),
      respuesta({ correoEnviado: true }),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Rechazar solicitud" }));
    const dialogo = await screen.findByRole("dialog");

    await userEvent.click(within(dialogo).getByRole("button", { name: "Rechazar solicitud" }));
    expect(await within(dialogo).findByText("Elegí el motivo del rechazo.")).toBeInTheDocument();

    await userEvent.selectOptions(within(dialogo).getByLabelText(/Motivo/), "FechaNoDisponible");
    await userEvent.type(within(dialogo).getByLabelText("Mensaje para el cliente"), "Ese día no abrimos");
    await userEvent.click(within(dialogo).getByRole("button", { name: "Rechazar solicitud" }));

    expect(await screen.findByRole("heading", { name: "Solicitud rechazada" })).toBeInTheDocument();
    expect(screen.getByText("Le avisamos al cliente por correo.")).toBeInTheDocument();
    const rechazo = simulado.mock.calls[2];
    expect(rechazo[0]).toBe("/api/gestion-solicitudes/s1/rechazar");
    expect(JSON.parse(rechazo[1].body)).toEqual({
      motivo: "FechaNoDisponible",
      mensaje: "Ese día no abrimos",
    });
  });

  it("si el servidor exige el mensaje, lo muestra junto al campo", async () => {
    simularRespuestas(
      respuesta(detalle()),
      faltanHoras(),
      errorDelServidor(422, { errores: { mensaje: ["Escribí el mensaje para el cliente."] } }),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Rechazar solicitud" }));
    const dialogo = await screen.findByRole("dialog");
    await userEvent.selectOptions(within(dialogo).getByLabelText(/Motivo/), "Otro");

    await userEvent.click(within(dialogo).getByRole("button", { name: "Rechazar solicitud" }));

    expect(await within(dialogo).findByText("Escribí el mensaje para el cliente.")).toBeInTheDocument();
  });

  it("una solicitud que ya no se puede procesar explica por qué y no ofrece responder", async () => {
    simularRespuestas(
      respuesta(
        detalle({
          estado: "Confirmada",
          puedeProcesarse: false,
          motivoNoProcesable: "Esta solicitud ya fue procesada.",
        }),
      ),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);

    expect(await screen.findByText("Esta solicitud ya fue procesada.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar solicitud" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rechazar solicitud" })).not.toBeInTheDocument();
  });

  it("una mesa dulce sola no lleva estimación y ya muestra el precio", async () => {
    simularRespuestas(
      respuesta(
        detalle({
          tipoPedido: "MesaDulce",
          tipoPedidoEtiqueta: "Mesa dulce",
          pisos: [],
          cubierta: null,
          precioBaseTorta: null,
          requiereEstimacion: false,
          items: [
            { productoId: "m1", nombre: "Alfajores", cantidad: 12, precioUnitario: 500, subtotal: 6000 },
          ],
          subtotalMesaDulce: 6000,
        }),
      ),
      respuesta(
        presupuesto({
          precioBaseTorta: null,
          subtotalMesaDulce: 6000,
          total: 6000,
          sena: 3000,
          saldo: 3000,
          horasManoObra: 0,
          manoObra: 0,
        }),
      ),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="s1" />);

    expect(await screen.findByText("Seña (50%)")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Horas de trabajo/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmar solicitud" })).toBeEnabled();
  });

  it("una solicitud que no existe no ofrece reintentar", async () => {
    simularRespuestas(
      errorDelServidor(404, {
        codigo: "NO_ENCONTRADO",
        erroresGenerales: ["No encontramos esa solicitud."],
      }),
    );
    renderConProveedores(<DetalleDeSolicitudNegocio id="otra" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No encontramos esa solicitud.");
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
  });
});
