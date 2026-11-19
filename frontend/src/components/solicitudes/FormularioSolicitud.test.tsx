import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { FormularioSolicitud } from "./FormularioSolicitud";

const empujar = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: empujar }),
}));

const opciones = {
  tipos: [],
  cubiertas: [
    { valor: "Crema", etiqueta: "Crema", precioPorKilo: 38000 },
    {
      valor: "PastaDeAzucar",
      etiqueta: "Pasta de azúcar",
      precioPorKilo: 49000,
    },
  ],
  formas: [
    { valor: "Redonda", etiqueta: "Redonda" },
    { valor: "Otra", etiqueta: "Otra" },
  ],
  pesosPorPiso: [1, 1.5, 2, 2.5, 3],
  sabores: [
    { valor: "Chocolate", etiqueta: "Chocolate" },
    { valor: "Otro", etiqueta: "Otro" },
  ],
  rellenos: [
    { valor: "DulceDeLeche", etiqueta: "Dulce de leche" },
    { valor: "Otro", etiqueta: "Otro" },
  ],
  mesaDulce: [
    {
      productoId: "p1",
      nombre: "Brigadeiros",
      descripcion: "Bolitas de chocolate.",
      imagen: null,
      precioDocena: 10800,
      precioUnidad: 900,
    },
  ],
  reglas: {
    maximoPisos: 5,
    pesoMinimoPorPisoKg: 1,
    pesoMaximoPorPisoKg: 10,
    pasoDePesoKg: 0.5,
    porcionesPorKilo: 10,
    cantidadMinimaMesaDulce: 6,
    multiploMesaDulce: 6,
    maximoImagenes: 5,
    tamanoMaximoImagenBytes: 5 * 1024 * 1024,
    plazoRespuestaDias: 2,
    porcentajeSena: 50,
  },
  textos: {
    avisoTorta: "Este es un precio estimado. Te respondemos en 2 días.",
    avisoMesaDulce: "El negocio revisará tu solicitud.",
    terminosMesaDulce: ["Abonás el 50% como seña.", "La seña NO se reintegra."],
  },
};

const horarios = {
  hoy: "2026-11-02",
  fechaMinima: "2026-11-06",
  fechaMaxima: "2026-11-07",
  anticipacionDias: 4,
  anticipacionMaximaDias: 30,
  aclaracion:
    "Los días tachados no se pueden elegir. Un pedido de torta personalizada se encarga con al menos 4 días y hasta 30 días de anticipación: podés elegir desde el viernes, 6 de noviembre de 2026 hasta el sábado, 7 de noviembre de 2026, en los días en que atendemos.",
  dias: [
    { fecha: "2026-11-06", horas: ["08:00", "08:30"], horasPasadas: [] },
    { fecha: "2026-11-07", horas: ["09:00"], horasPasadas: [] },
  ],
};

const estimacion = {
  pisos: [{ numeroPiso: 1, porciones: 20 }],
  pesoTotalKg: 2,
  porcionesTotales: 20,
  precioBaseTorta: 76000,
  items: [],
  subtotalMesaDulce: null,
  totalEstimado: 76000,
  senaEstimada: 38000,
};

const solicitudCreada = { id: "s1", numeroSolicitud: 9 };

interface Servidor {
  /** Lo que responde `POST /solicitudes/estimar`. */
  estimar: { status: number; cuerpo: unknown };
  /** Lo que responde `POST /solicitudes`. */
  crear: { status: number; cuerpo: unknown };
  /** Lo que responde `POST /solicitudes/revisar-armado`. */
  revisarArmado: { status: number; cuerpo: unknown };
}

/** Un servidor simulado que responde según la dirección: las pantallas piden varias cosas a la vez. */
function simularServidor(cambios: Partial<Servidor> = {}) {
  const servidor: Servidor = {
    estimar: { status: 200, cuerpo: estimacion },
    crear: { status: 201, cuerpo: solicitudCreada },
    revisarArmado: { status: 200, cuerpo: { errores: {} } },
    ...cambios,
  };
  const simulado = vi.fn((direccion: string, opciones?: RequestInit) => {
    const metodo = opciones?.method ?? "GET";
    let respuesta: { status: number; cuerpo: unknown };
    if (direccion.endsWith("/solicitudes/opciones"))
      respuesta = { status: 200, cuerpo: opciones_() };
    else if (direccion.includes("/solicitudes/horarios-retiro"))
      respuesta = { status: 200, cuerpo: horarios };
    else if (direccion.endsWith("/solicitudes/estimar")) respuesta = servidor.estimar;
    else if (direccion.endsWith("/solicitudes/revisar-armado")) respuesta = servidor.revisarArmado;
    else if (direccion.endsWith("/api/solicitudes") && metodo === "POST")
      respuesta = servidor.crear;
    else respuesta = { status: 404, cuerpo: {} };
    return Promise.resolve(
      new Response(JSON.stringify(respuesta.cuerpo), {
        status: respuesta.status,
        headers: { "content-type": "application/json" },
      }),
    );
  });
  vi.stubGlobal("fetch", simulado);
  return simulado;
}
const opciones_ = () => opciones;

/** Lo que se mandó en el último pedido a una dirección, ya como objeto. */
function ultimoPedidoA(simulado: ReturnType<typeof simularServidor>, final: string) {
  const llamadas = simulado.mock.calls.filter(
    ([direccion, op]) => direccion.endsWith(final) && op?.method === "POST",
  );
  return JSON.parse(llamadas.at(-1)?.[1]?.body as string);
}

afterEach(() => {
  vi.unstubAllGlobals();
  empujar.mockClear();
});

/** "Enviar solicitud" muestra el resumen; recién al confirmarlo se envía. */
async function enviarYConfirmar() {
  await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));
  const dialogo = await screen.findByRole("dialog", { name: "¿Confirmar pedido personalizado?" });
  await userEvent.click(within(dialogo).getByRole("button", { name: "Confirmar y enviar" }));
  return dialogo;
}

describe("FormularioSolicitud", () => {
  it("muestra la carga y después las cubiertas con su precio por kilo, tal como las informa el servidor", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);

    expect(screen.getByRole("status")).toHaveTextContent("Cargando las opciones");
    expect(await screen.findByRole("heading", { name: "Cubierta" })).toBeInTheDocument();
    expect(screen.getByText(/\$\s?38\.000 el kilo/)).toBeInTheDocument();
    expect(screen.getByText(/\$\s?49\.000 el kilo/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Piso 1" })).toBeInTheDocument();
  });

  it("si no se pueden cargar las opciones, muestra el mensaje del servidor y deja reintentar", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            statusCode: 403,
            codigo: "SIN_PERMISO",
            errores: {},
            erroresGenerales: ["No tenés permiso para realizar esta acción."],
          }),
          { status: 403, headers: { "content-type": "application/json" } },
        ),
      ),
    );
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No tenés permiso para realizar esta acción.",
    );
    expect(screen.getByRole("button", { name: "Intentar de nuevo" })).toBeInTheDocument();
  });

  it("aclara que cada piso lleva su sabor y relleno, cuál es la base, y la forma se elige una vez por su figura", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    await screen.findByRole("group", { name: "Piso 1" });
    expect(screen.getByText(/Cada piso lleva su propio sabor de bizcochuelo/)).toBeInTheDocument();

    const formas = screen.getByRole("group", { name: /^Forma de la torta/ });
    await userEvent.click(within(formas).getByRole("radio", { name: "Redonda" }));
    expect(within(formas).getByRole("radio", { name: "Redonda" })).toBeChecked();

    await userEvent.click(screen.getByRole("button", { name: "Agregar un piso" }));
    expect(screen.getByRole("group", { name: "Piso 1 (base)" })).toBeInTheDocument();
    const arriba = screen.getByRole("group", { name: "Piso 2 (arriba)" });
    expect(within(arriba).getByLabelText(/^Sabor del bizcochuelo del piso 2/)).toBeInTheDocument();
    expect(within(arriba).queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getAllByRole("radio", { name: "Redonda" })).toHaveLength(1);
  });

  it("junto al calendario explica por qué hay días tachados, con el texto del servidor", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);

    expect(await screen.findByRole("group", { name: "Día de retiro" })).toHaveAccessibleDescription(
      horarios.aclaracion,
    );
  });

  it("avisa enseguida, sin enviar, si un piso pesa más que el de abajo", async () => {
    const simulado = simularServidor({
      revisarArmado: {
        status: 200,
        cuerpo: { errores: { "pisos.1.pesoKg": ["El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg)."] } },
      },
    });
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    await screen.findByRole("group", { name: "Piso 1" });
    await userEvent.click(screen.getByRole("button", { name: "Agregar un piso" }));
    await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 1/), "1");
    await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 2/), "2");

    expect(await screen.findByText("El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg).")).toBeInTheDocument();
    expect(ultimoPedidoA(simulado, "/solicitudes/revisar-armado").pisos).toEqual([
      expect.objectContaining({ pesoKg: 1 }),
      expect.objectContaining({ pesoKg: 2 }),
    ]);
    expect(simulado.mock.calls.some(([url, init]) => String(url).endsWith("/api/solicitudes") && init?.method === "POST")).toBe(false);
  });

  it("se pueden agregar pisos hasta el máximo que indica el servidor, y quitarlos", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    await screen.findByRole("group", { name: "Piso 1" });
    const agregar = screen.getByRole("button", { name: "Agregar un piso" });

    for (let i = 0; i < 4; i++) await userEvent.click(agregar);

    expect(screen.getByRole("group", { name: "Piso 5 (arriba)" })).toBeInTheDocument();
    expect(agregar).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Quitar piso 5" }));
    expect(screen.queryByRole("group", { name: "Piso 5" })).not.toBeInTheDocument();
    expect(agregar).toBeEnabled();
  });

  it("el peso se elige de la lista que informa el servidor, y no se pide tamaño", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    await screen.findByRole("group", { name: "Piso 1" });

    expect(screen.queryByLabelText(/^Tamaño/)).not.toBeInTheDocument();
    const peso = screen.getByLabelText(/^Peso del piso 1/);

    expect(
      within(peso)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Elegí el peso", "1 kg", "1,5 kg", "2 kg", "2,5 kg", "3 kg"]);
  });

  it("si elige 'Otro' en forma, sabor o relleno, pide describirlo", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    await screen.findByRole("group", { name: "Piso 1" });
    expect(screen.queryByLabelText(/¿Qué forma querés\?/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Otra" }));
    await userEvent.selectOptions(screen.getByLabelText(/^Sabor del bizcochuelo del piso 1/), "Otro");
    await userEvent.selectOptions(screen.getByLabelText(/^Relleno del piso 1/), "Otro");

    expect(screen.getByLabelText(/¿Qué forma querés\?/)).toBeInTheDocument();
    expect(screen.getByLabelText(/¿Qué sabor querés\?/)).toBeInTheDocument();
    expect(screen.getByLabelText(/¿Qué relleno querés\?/)).toBeInTheDocument();
    expect(
      screen.getByText("Es solo una aclaración: no cambia el precio estimado."),
    ).toBeInTheDocument();
  });

  it("muestra el precio estimado y las porciones que calculó el servidor, sin calcular nada", async () => {
    simularServidor();
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
    await screen.findByRole("group", { name: "Piso 1" });

    await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 1/), "2");

    const resumen = await screen.findByRole("region", { name: "Resumen" }, { timeout: 4000 });
    expect(
      await within(resumen).findByText("Precio estimado", {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    // El precio base de la torta y el total salen los dos del servidor.
    expect(within(resumen).getAllByText(/\$\s?76\.000/)).toHaveLength(2);
    expect(within(resumen).getByText("2 kg")).toBeInTheDocument();
    expect(screen.getByText("Porciones estimadas: 20")).toBeInTheDocument();
    expect(within(resumen).getByText(/Seña si se confirma: \$\s?38\.000/)).toBeInTheDocument();
    expect(within(resumen).getByText(/Te respondemos en 2 días/)).toBeInTheDocument();
  });

  it("mientras la solicitud está incompleta, el servidor no estima y se pide completar los datos", async () => {
    simularServidor({
      estimar: {
        status: 400,
        cuerpo: {
          statusCode: 400,
          codigo: "DATOS_INVALIDOS",
          errores: { cubierta: ["Elegí el tipo de cubierta."] },
          erroresGenerales: [],
        },
      },
    });
    renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);

    expect(
      await screen.findByText("Completá los datos del pedido para ver el precio estimado."),
    ).toBeInTheDocument();
  });

  describe("mesa dulce", () => {
    it("en una torta, la mesa dulce se agrega a pedido; las cantidades suben de a 6", async () => {
      simularServidor();
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });
      expect(screen.queryByText("Brigadeiros")).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole("checkbox", { name: /agregar una mesa dulce/ }));
      expect(screen.getByText("Brigadeiros")).toBeInTheDocument();
      expect(screen.getByText(/\$\s?10\.800 la docena/)).toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("button", {
          name: "Agregar 6 unidades de Brigadeiros",
        }),
      );
      await userEvent.click(
        screen.getByRole("button", {
          name: "Agregar 6 unidades de Brigadeiros",
        }),
      );
      expect(screen.getByLabelText("Unidades de Brigadeiros")).toHaveTextContent("12 u.");

      await userEvent.click(
        screen.getByRole("button", {
          name: "Quitar 6 unidades de Brigadeiros",
        }),
      );
      expect(screen.getByLabelText("Unidades de Brigadeiros")).toHaveTextContent("6 u.");
    });

    it("una mesa dulce sola ya muestra los productos, no pide pisos y exige aceptar los términos que dicta el servidor", async () => {
      simularServidor();
      renderConProveedores(<FormularioSolicitud tipoInicial="MesaDulce" />);

      expect(await screen.findByText("Brigadeiros")).toBeInTheDocument();
      expect(screen.queryByRole("group", { name: "Piso 1" })).not.toBeInTheDocument();
      expect(screen.getByText("La seña NO se reintegra.")).toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: /Leí y acepto los términos/ })).not.toBeChecked();
    });
  });

  describe("enviar", () => {
    async function completarRetiro() {
      await userEvent.click(
        await screen.findByRole("button", { name: /, 6 de noviembre de 2026/ }),
      );
      await userEvent.click(screen.getByRole("button", { name: "08:30 hs" }));
    }

    it("hasta que no se elige día y hora, el botón no se habilita", async () => {
      simularServidor();
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });

      expect(screen.getByRole("button", { name: "Enviar solicitud" })).toBeDisabled();
      await completarRetiro();
      expect(screen.getByRole("button", { name: "Enviar solicitud" })).toBeEnabled();
    });

    it("manda lo que el cliente completó y, si el servidor la registra, lo lleva al detalle", async () => {
      const simulado = simularServidor();
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });

      await userEvent.click(screen.getByRole("radio", { name: /Crema/ }));
      await userEvent.click(screen.getByRole("radio", { name: "Redonda" }));
      await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 1/), "2.5");
      await userEvent.selectOptions(screen.getByLabelText(/^Sabor del bizcochuelo del piso 1/), "Chocolate");
      await userEvent.selectOptions(screen.getByLabelText(/^Relleno del piso 1/), "DulceDeLeche");
      await userEvent.type(screen.getByLabelText(/Dedicatoria/), "Feliz cumple");
      await completarRetiro();
      await enviarYConfirmar();

      await waitFor(() => expect(empujar).toHaveBeenCalledWith("/solicitud/s1"));
      expect(ultimoPedidoA(simulado, "/api/solicitudes")).toMatchObject({
        tipoPedido: "Torta",
        cubierta: "Crema",
        pisos: [
          {
            forma: "Redonda",
            pesoKg: 2.5,
            sabor: "Chocolate",
            relleno: "DulceDeLeche",
          },
        ],
        fecha: "2026-11-06",
        hora: "08:30",
        dedicatoria: "Feliz cumple",
        imagenes: [],
      });
    });

    it("antes de enviar muestra el resumen de la solicitud y, si el cliente vuelve, no la envía", async () => {
      const simulado = simularServidor();
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });

      await userEvent.click(screen.getByRole("radio", { name: /Crema/ }));
      await userEvent.click(screen.getByRole("radio", { name: "Redonda" }));
      await userEvent.selectOptions(screen.getByLabelText(/^Peso del piso 1/), "2.5");
      await userEvent.selectOptions(screen.getByLabelText(/^Sabor del bizcochuelo del piso 1/), "Chocolate");
      await userEvent.selectOptions(screen.getByLabelText(/^Relleno del piso 1/), "DulceDeLeche");
      await completarRetiro();
      await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));

      const dialogo = await screen.findByRole("dialog", { name: "¿Confirmar pedido personalizado?" });
      expect(within(dialogo).getByText("Torta personalizada")).toBeInTheDocument();
      expect(within(dialogo).getByText(/Piso 1: Redonda, 2\.5 kg/)).toBeInTheDocument();
      expect(within(dialogo).getByText(/a las 08:30 hs, en el local/)).toBeInTheDocument();
      expect(within(dialogo).getByText(/todavía no es un pedido/)).toBeInTheDocument();

      await userEvent.click(within(dialogo).getByRole("button", { name: "Volver" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(simulado.mock.calls.some(([url, init]) => String(url).endsWith("/api/solicitudes") && init?.method === "POST")).toBe(false);
    });

    it("si un piso pesa más que el de abajo, el error del servidor aparece en ese piso y el de forma, en la forma de la torta", async () => {
      simularServidor({
        crear: {
          status: 422,
          cuerpo: {
            statusCode: 422,
            codigo: "REGLA_DE_NEGOCIO",
            errores: {
              "pisos.1.pesoKg": ["El piso 2 no puede pesar más que el piso 1, que va abajo (1 kg)."],
              "pisos.1.forma": ["Todos los pisos de la torta tienen que tener la misma forma."],
            },
            erroresGenerales: [],
          },
        },
      });
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });
      await userEvent.click(screen.getByRole("button", { name: "Agregar un piso" }));
      await completarRetiro();

      await enviarYConfirmar();

      const arriba = screen.getByRole("group", { name: "Piso 2 (arriba)" });
      expect(await within(arriba).findByText(/no puede pesar más que el piso 1/)).toBeInTheDocument();
      expect(
        within(screen.getByRole("group", { name: /^Forma de la torta/ })).getByText(
          "Todos los pisos de la torta tienen que tener la misma forma.",
        ),
      ).toBeInTheDocument();
    });

    it("los errores del servidor se muestran junto a cada campo, incluso dentro de un piso", async () => {
      simularServidor({
        crear: {
          status: 400,
          cuerpo: {
            statusCode: 400,
            codigo: "DATOS_INVALIDOS",
            errores: {
              cubierta: ["Elegí el tipo de cubierta."],
              "pisos.0.pesoKg": ["El peso mínimo por piso es de 1 kg."],
              "pisos.0.forma": ["Elegí la forma del piso."],
            },
            erroresGenerales: [],
          },
        },
      });
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });
      await completarRetiro();

      await enviarYConfirmar();

      expect(await screen.findByText("El peso mínimo por piso es de 1 kg.")).toBeInTheDocument();
      expect(screen.getByText("Elegí la forma del piso.")).toBeInTheDocument();
      expect(screen.getByText("Elegí el tipo de cubierta.")).toBeInTheDocument();
      expect(screen.getByText("Revisá los campos marcados.")).toBeInTheDocument();
      expect(empujar).not.toHaveBeenCalled();
    });

    it("un error general del servidor (por ejemplo, el límite de solicitudes) se muestra en un aviso", async () => {
      simularServidor({
        crear: {
          status: 409,
          cuerpo: {
            statusCode: 409,
            codigo: "REGLA_DE_NEGOCIO",
            errores: {},
            erroresGenerales: ["Ya tenés un pedido personalizado en curso."],
          },
        },
      });
      renderConProveedores(<FormularioSolicitud tipoInicial="Torta" />);
      await screen.findByRole("group", { name: "Piso 1" });
      await completarRetiro();

      await enviarYConfirmar();

      expect(
        await screen.findByText("Ya tenés un pedido personalizado en curso."),
      ).toBeInTheDocument();
    });
  });
});
