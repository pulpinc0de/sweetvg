import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderConProveedores } from "@/test/utilidades";
import { ReenviarSolicitud } from "./ReenviarSolicitud";

const empujar = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: empujar }),
  useParams: () => ({ id: "s1" }),
}));

const opciones = {
  tipos: [],
  cubiertas: [
    { valor: "Crema", etiqueta: "Crema", precioPorKilo: 38000 },
    { valor: "PastaDeAzucar", etiqueta: "Pasta de azúcar", precioPorKilo: 49000 },
  ],
  formas: [
    { valor: "Redonda", etiqueta: "Redonda" },
    { valor: "Otra", etiqueta: "Otra" },
  ],
  tamanos: [
    { valor: "Pequeno", etiqueta: "Pequeño" },
    { valor: "Mediano", etiqueta: "Mediano" },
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
      descripcion: null,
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
  textos: { avisoTorta: "Aviso de la torta.", avisoMesaDulce: "Aviso.", terminosMesaDulce: [] },
};

const horarios = {
  hoy: "2026-11-02",
  fechaMinima: "2026-11-06",
  anticipacionDias: 4,
  dias: [{ fecha: "2026-11-06", horas: ["08:00", "08:30"], horasPasadas: [] }],
};

const borrador = (cambios = {}) => ({
  solicitudOriginalId: "s1",
  tipoPedido: "Torta",
  cubierta: "PastaDeAzucar",
  pisos: [
    {
      forma: "Otra",
      formaPersonalizada: "Dinosaurio",
      tamano: "Mediano",
      pesoKg: 2.5,
      sabor: "Chocolate",
      saborPersonalizado: "",
      relleno: "Otro",
      rellenoPersonalizado: "Coco rallado",
    },
  ],
  items: [],
  tematica: "Dinosaurios",
  dedicatoria: "Feliz cumple Leo",
  imagenes: [{ ruta: "solicitudes/c1/a.png", url: "https://almacenamiento.example/a.png?token=t" }],
  fecha: "2026-11-06",
  hora: "08:30",
  avisos: [],
  ...cambios,
});

interface Respuesta {
  status: number;
  cuerpo: unknown;
}

function simularServidor(
  borradorRespuesta: Respuesta,
  reenvio: Respuesta = { status: 201, cuerpo: { id: "s2" } },
) {
  const simulado = vi.fn((direccion: string, op?: RequestInit) => {
    const metodo = op?.method ?? "GET";
    let respuesta: Respuesta = { status: 404, cuerpo: {} };
    if (direccion.endsWith("/solicitudes/opciones")) respuesta = { status: 200, cuerpo: opciones };
    else if (direccion.includes("/solicitudes/horarios-retiro"))
      respuesta = { status: 200, cuerpo: horarios };
    else if (direccion.endsWith("/solicitudes/estimar"))
      respuesta = {
        status: 400,
        cuerpo: { statusCode: 400, codigo: "DATOS_INVALIDOS", errores: {}, erroresGenerales: [] },
      };
    else if (direccion.endsWith("/solicitudes/s1/borrador-reenvio")) respuesta = borradorRespuesta;
    else if (direccion.endsWith("/solicitudes/s1/reenviar") && metodo === "POST")
      respuesta = reenvio;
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

afterEach(() => {
  vi.unstubAllGlobals();
  empujar.mockClear();
});

describe("ReenviarSolicitud", () => {
  it("muestra la carga y después el formulario con los mismos datos de la solicitud vencida", async () => {
    simularServidor({ status: 200, cuerpo: borrador() });
    renderConProveedores(<ReenviarSolicitud id="s1" />);

    expect(screen.getByRole("status")).toHaveTextContent("Preparando tu solicitud");
    expect(await screen.findByRole("group", { name: "Piso 1" })).toBeInTheDocument();

    expect(
      screen.getByText(/Cargamos los mismos datos de tu solicitud anterior/),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Pasta de azúcar/ })).toBeChecked();
    expect(screen.getByLabelText(/^Forma/)).toHaveValue("Otra");
    expect(screen.getByLabelText(/¿Qué forma querés\?/)).toHaveValue("Dinosaurio");
    expect(screen.getByLabelText(/^Tamaño/)).toHaveValue("Mediano");
    expect(screen.getByLabelText(/^Peso estimado/)).toHaveValue("2.5");
    expect(screen.getByLabelText(/¿Qué relleno querés\?/)).toHaveValue("Coco rallado");
    expect(screen.getByLabelText(/Dedicatoria/)).toHaveValue("Feliz cumple Leo");
    expect(screen.getByLabelText(/Temática y decoración/)).toHaveValue("Dinosaurios");
    expect(screen.getByAltText("Imagen de referencia 1")).toBeInTheDocument();
    expect(screen.getByText("1 de 5 · JPG, PNG o WebP")).toBeInTheDocument();
  });

  it("si el día de retiro de antes sigue sirviendo, ya sale elegido", async () => {
    simularServidor({ status: 200, cuerpo: borrador() });
    renderConProveedores(<ReenviarSolicitud id="s1" />);
    await screen.findByRole("group", { name: "Piso 1" });

    expect(await screen.findByRole("button", { name: /, 6 de noviembre de 2026/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "08:30 hs" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Enviar solicitud" })).toBeEnabled();
  });

  it("muestra lo que cambió respecto de la solicitud original y deja elegir la fecha de nuevo", async () => {
    simularServidor({
      status: 200,
      cuerpo: borrador({
        fecha: null,
        hora: null,
        avisos: [
          "Quitamos Brigadeiros porque ya no está disponible.",
          "El día y la hora de retiro que habías elegido ya no están disponibles. Elegí una fecha nueva.",
        ],
      }),
    });
    renderConProveedores(<ReenviarSolicitud id="s1" />);

    expect(
      await screen.findByText("Quitamos Brigadeiros porque ya no está disponible."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Elegí una fecha nueva/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar solicitud" })).toBeDisabled();
  });

  it("la mesa dulce se precarga con sus cantidades", async () => {
    simularServidor({
      status: 200,
      cuerpo: borrador({
        tipoPedido: "TortaConMesaDulce",
        items: [{ productoId: "p1", cantidad: 12 }],
      }),
    });
    renderConProveedores(<ReenviarSolicitud id="s1" />);

    expect(await screen.findByLabelText("Unidades de Brigadeiros")).toHaveTextContent("12 u.");
    expect(screen.getByRole("checkbox", { name: /agregar una mesa dulce/ })).toBeChecked();
  });

  it("al enviar, reenvía la solicitud vencida con lo que quedó en el formulario y lleva a la nueva", async () => {
    const simulado = simularServidor({ status: 200, cuerpo: borrador() });
    renderConProveedores(<ReenviarSolicitud id="s1" />);
    await screen.findByRole("group", { name: "Piso 1" });
    await screen.findByRole("button", { name: "08:30 hs" });

    await userEvent.clear(screen.getByLabelText(/Dedicatoria/));
    await userEvent.type(screen.getByLabelText(/Dedicatoria/), "Feliz cumple Santi");
    await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));

    await waitFor(() => expect(empujar).toHaveBeenCalledWith("/solicitud/s2"));
    const llamada = simulado.mock.calls.find(
      ([direccion, op]) => direccion.endsWith("/solicitudes/s1/reenviar") && op?.method === "POST",
    );
    expect(JSON.parse(llamada?.[1]?.body as string)).toMatchObject({
      tipoPedido: "Torta",
      cubierta: "PastaDeAzucar",
      pisos: [{ forma: "Otra", formaPersonalizada: "Dinosaurio", tamano: "Mediano", pesoKg: 2.5 }],
      fecha: "2026-11-06",
      hora: "08:30",
      dedicatoria: "Feliz cumple Santi",
      imagenes: ["solicitudes/c1/a.png"],
    });
  });

  it("si la solicitud ya se reenvió, lo explica y lleva a Mis Pedidos, sin ofrecer reintentar", async () => {
    simularServidor({
      status: 409,
      cuerpo: {
        statusCode: 409,
        codigo: "REGLA_DE_NEGOCIO",
        errores: {},
        erroresGenerales: ["Esta solicitud ya fue reenviada: encontrala en Mis Pedidos."],
      },
    });
    renderConProveedores(<ReenviarSolicitud id="s1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Esta solicitud ya fue reenviada");
    expect(screen.queryByRole("button", { name: "Intentar de nuevo" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Mis Pedidos" })).toHaveAttribute(
      "href",
      "/mis-pedidos",
    );
  });
});
