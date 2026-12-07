import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cuerpoEnviado, falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";
import { BotonCerrarSesion } from "./BotonCerrarSesion";
import { FormularioCambiarContrasena } from "./FormularioCambiarContrasena";
import { FormularioRecuperar } from "./FormularioRecuperar";
import { MarcoAutenticacion, TituloDePantalla } from "./MarcoAutenticacion";
import { ReenviarVerificacion } from "./ReenviarVerificacion";
import { VerificarCorreo } from "./VerificarCorreo";
import { VideoDeIngreso } from "./VideoDeIngreso";

const recargarEn = vi.hoisted(() => vi.fn());
vi.mock("@/lib/navegacion", () => ({ recargarEn }));
let parametros = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => parametros,
}));

beforeEach(() => {
  parametros = new URLSearchParams();
  recargarEn.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

const boton = (name: string) => screen.getByRole("button", { name });

describe("cerrar sesión", () => {
  const abrir = async (respuesta: unknown) => {
    const usuario = userEvent.setup();
    simularApi({ "POST auth/cerrar-sesion": respuesta });
    renderConProveedores(<BotonCerrarSesion />);
    await usuario.click(boton("Cerrar sesión"));
    return usuario;
  };

  it("pide confirmación y se puede cancelar", async () => {
    const usuario = await abrir(undefined);

    await usuario.click(boton("Cancelar"));

    expect(screen.queryByText("¿Querés cerrar sesión?")).not.toBeInTheDocument();
    expect(recargarEn).not.toHaveBeenCalled();
  });

  it.each([
    ["cuando sale bien", undefined],
    ["si la sesión ya había terminado", falla(401)],
    ["si el servidor falla", falla(500)],
  ])("vuelve al inicio %s", async (_caso, respuesta) => {
    const usuario = await abrir(respuesta);

    await usuario.click(screen.getAllByRole("button", { name: "Cerrar sesión" }).at(-1)!);

    await waitFor(() => expect(recargarEn).toHaveBeenCalledWith("/"));
  });
});

describe("cambiar la contraseña", () => {
  const completar = async (repetida = "Nueva2026") => {
    const usuario = userEvent.setup();
    await usuario.type(screen.getByLabelText(/Contraseña actual/), "Actual2026");
    await usuario.type(screen.getByLabelText(/^Contraseña nueva/), "Nueva2026");
    await usuario.type(screen.getByLabelText(/Repetí la contraseña nueva/), repetida);
    await usuario.click(boton("Cambiar contraseña"));
  };

  it("exige los campos y que las nuevas coincidan", async () => {
    const llamadas = simularApi({});
    renderConProveedores(<FormularioCambiarContrasena />);

    await userEvent.click(boton("Cambiar contraseña"));
    expect(await screen.findByText("Ingresá tu contraseña actual.")).toBeInTheDocument();

    await completar("otra");
    expect(await screen.findByText("Las contraseñas no coinciden.")).toBeInTheDocument();
    expect(llamadas).not.toHaveBeenCalled();
  });

  it("muestra el mensaje del servidor y avisa que terminó", async () => {
    const alExito = vi.fn();
    simularApi({ "POST auth/cambiar-contrasena": { mensaje: "Listo." } });
    renderConProveedores(<FormularioCambiarContrasena alExito={alExito} />);

    await completar();

    expect(await screen.findByText("Listo.")).toBeInTheDocument();
    await waitFor(() => expect(alExito).toHaveBeenCalled());
  });

  it("sin aviso de éxito y con errores del servidor", async () => {
    simularApi({
      "POST auth/cambiar-contrasena": falla(422, { errores: { contrasenaActual: ["No es esa."] } }),
    });
    renderConProveedores(<FormularioCambiarContrasena />);

    await completar();

    expect(await screen.findByText("No es esa.")).toBeInTheDocument();
  });
});

describe("recuperar la contraseña", () => {
  it("valida el correo y muestra el resultado", async () => {
    const usuario = userEvent.setup();
    const llamadas = simularApi({ "POST auth/recuperar": { mensaje: "Revisá tu correo." } });
    renderConProveedores(<FormularioRecuperar />);

    await usuario.type(screen.getByLabelText(/Correo/), "mal");
    await usuario.click(boton("Enviar enlace de recuperación"));
    expect(await screen.findByText("Ingresá un correo electrónico válido.")).toBeInTheDocument();

    await usuario.clear(screen.getByLabelText(/Correo/));
    await usuario.type(screen.getByLabelText(/Correo/), "ana@x.com");
    await usuario.click(boton("Enviar enlace de recuperación"));

    expect(await screen.findByText("Revisá tu correo.")).toBeInTheDocument();
    expect(cuerpoEnviado(llamadas, "POST auth/recuperar")).toEqual({ email: "ana@x.com" });
  });

  it("muestra los errores del servidor", async () => {
    const usuario = userEvent.setup();
    simularApi({ "POST auth/recuperar": falla(429, { erroresGenerales: ["Esperá un momento."] }) });
    renderConProveedores(<FormularioRecuperar />);

    await usuario.type(screen.getByLabelText(/Correo/), "ana@x.com");
    await usuario.click(boton("Enviar enlace de recuperación"));

    expect(await screen.findByText("Esperá un momento.")).toBeInTheDocument();
  });
});

describe("reenviar la verificación", () => {
  it("pide el correo si no lo conoce", async () => {
    const usuario = userEvent.setup();
    simularApi({ "POST auth/tienda/reenviar-verificacion": { mensaje: "Enviado." } });
    renderConProveedores(<ReenviarVerificacion />);

    await usuario.click(boton("Enviarme un enlace nuevo"));
    expect(await screen.findByText("Ingresá tu correo electrónico.")).toBeInTheDocument();
    await usuario.type(screen.getByLabelText(/Correo/), "ana@x.com");
    await usuario.click(boton("Enviarme un enlace nuevo"));

    expect(await screen.findByText("Enviado.")).toBeInTheDocument();
  });

  it("con el correo conocido solo muestra el botón y los errores", async () => {
    simularApi({
      "POST auth/tienda/reenviar-verificacion": falla(500, { erroresGenerales: ["No salió."] }),
    });
    renderConProveedores(<ReenviarVerificacion email="ana@x.com" />);

    expect(screen.queryByLabelText(/Correo/)).not.toBeInTheDocument();
    await userEvent.click(boton("Enviarme un enlace nuevo"));

    expect(await screen.findByText("No salió.")).toBeInTheDocument();
  });
});

describe("confirmar el correo", () => {
  it("sin token explica que el enlace está incompleto", () => {
    simularApi({});
    renderConProveedores(<VerificarCorreo />);

    expect(screen.getByText(/El enlace está incompleto/)).toBeInTheDocument();
  });

  it("confirma una sola vez y entra a la tienda", async () => {
    parametros = new URLSearchParams("token=abc");
    const llamadas = simularApi({ "POST auth/tienda/verificar-correo": { usuario: {} } });
    renderConProveedores(<VerificarCorreo />);

    await waitFor(() => expect(recargarEn).toHaveBeenCalledWith("/"));
    expect(llamadas).toHaveBeenCalledTimes(1);
  });

  it("muestra por qué no se pudo", async () => {
    parametros = new URLSearchParams("token=abc");
    simularApi({
      "POST auth/tienda/verificar-correo": falla(409, { erroresGenerales: ["El enlace venció."] }),
    });
    renderConProveedores(<VerificarCorreo />);

    expect(await screen.findByText("El enlace venció.")).toBeInTheDocument();
  });

  it("mientras tanto avisa que está confirmando", () => {
    parametros = new URLSearchParams("token=abc");
    simularApi({ "POST auth/tienda/verificar-correo": sinResponder });
    renderConProveedores(<VerificarCorreo />);

    expect(screen.getByRole("status")).toHaveTextContent("estamos confirmando");
  });
});

it("el marco muestra el contenido con su título", () => {
  renderConProveedores(
    <MarcoAutenticacion>
      <TituloDePantalla descripcion="Detalle">Título</TituloDePantalla>
    </MarcoAutenticacion>,
  );

  expect(screen.getByRole("main")).toHaveTextContent("Detalle");
});

describe("VideoDeIngreso", () => {
  const reproducir = vi.fn().mockResolvedValue(undefined);
  const pausar = vi.fn();
  beforeEach(() => {
    reproducir.mockClear();
    pausar.mockClear();
    HTMLMediaElement.prototype.play = reproducir;
    HTMLMediaElement.prototype.pause = pausar;
  });

  it("el marco acompaña el formulario con un video decorativo, sin sonido y en bucle", () => {
    const { container } = renderConProveedores(
      <MarcoAutenticacion>
        <p>formulario</p>
      </MarcoAutenticacion>,
    );

    const video = container.querySelector("video")!;
    expect(video).toHaveAttribute("src", "/login.mp4");
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute("aria-hidden", "true");
  });

  it("el botón pausa el video y lo vuelve a reproducir", async () => {
    const { container } = renderConProveedores(<VideoDeIngreso />);
    const video = container.querySelector("video")!;
    // jsdom no reproduce nada: se simula un video que ya está andando.
    Object.defineProperty(video, "paused", { value: false, configurable: true });

    await userEvent.click(screen.getByRole("button", { name: "Pausar el video" }));
    expect(pausar).toHaveBeenCalled();
    Object.defineProperty(video, "paused", { value: true, configurable: true });
    fireEvent.pause(video);

    await userEvent.click(screen.getByRole("button", { name: "Reproducir el video" }));
    expect(reproducir).toHaveBeenCalled();
  });

  it("si la persona pidió reducir el movimiento, arranca detenido", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    renderConProveedores(<VideoDeIngreso />);

    expect(pausar).toHaveBeenCalled();
  });
});
