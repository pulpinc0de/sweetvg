import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { falla, renderConProveedores, simularApi, sinResponder } from "@/test/utilidades";

// El botón real es de Google: se reemplaza por tres botones que simulan lo que puede devolver.
vi.mock("@react-oauth/google", () => ({
  GoogleOAuthProvider: ({ children }: { children: ReactNode }) => children,
  GoogleLogin: ({
    onSuccess,
    onError,
  }: {
    onSuccess: (r: { credential?: string }) => void;
    onError: () => void;
  }) => (
    <>
      <button onClick={() => onSuccess({ credential: "token" })}>Elegir cuenta</button>
      <button onClick={() => onSuccess({})}>Sin credencial</button>
      <button onClick={onError}>Fallar</button>
    </>
  ),
}));

/** El identificador de Google se lee al cargar el componente: se importa después de definirlo. */
async function cargar(id: string) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", id);
  const { BotonGoogle } = await import("./BotonGoogle");
  const alExito = vi.fn();
  const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
  renderConProveedores(
    <QueryClientProvider client={new QueryClient()}>
      <BotonGoogle superficie="tienda" alExito={alExito} />
    </QueryClientProvider>,
  );
  return alExito;
}

const boton = (name: string) => screen.getByRole("button", { name });
const SIN_GOOGLE = "No pudimos conectar con Google. Intentá de nuevo.";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("BotonGoogle", () => {
  it("sin configuración no se muestra", async () => {
    await cargar("");

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("ingresa con la credencial de Google", async () => {
    simularApi({ "POST auth/tienda/google": { usuario: {} } });
    const alExito = await cargar("cliente-123");

    await userEvent.click(boton("Elegir cuenta"));

    await waitFor(() => expect(alExito).toHaveBeenCalled());
  });

  it.each(["Sin credencial", "Fallar"])("avisa si Google no responde bien (%s)", async (accion) => {
    await cargar("cliente-123");

    await userEvent.click(boton(accion));

    expect(screen.getByText(SIN_GOOGLE)).toBeInTheDocument();
  });

  it("muestra el motivo del rechazo del servidor", async () => {
    simularApi({ "POST auth/tienda/google": falla(403, { erroresGenerales: ["No podés entrar."] }) });
    await cargar("cliente-123");

    await userEvent.click(boton("Elegir cuenta"));

    expect(await screen.findByText("No podés entrar.")).toBeInTheDocument();
  });

  it("mientras ingresa lo avisa", async () => {
    simularApi({ "POST auth/tienda/google": sinResponder });
    await cargar("cliente-123");

    await userEvent.click(boton("Elegir cuenta"));

    expect(await screen.findByText("Ingresando con Google…")).toBeInTheDocument();
  });
});
