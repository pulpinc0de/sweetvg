import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { recargarEn } from "@/lib/navegacion";
import { errorDelServidor, renderConProveedores, simularRespuestas } from "@/test/utilidades";
import { useCerrarSesion } from "./useSesion";

vi.mock("@/lib/navegacion", () => ({ recargarEn: vi.fn() }));

function BotonSalir() {
  const cerrarSesion = useCerrarSesion();
  return <button onClick={() => cerrarSesion.mutate()}>Cerrar sesión</button>;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(recargarEn).mockClear();
});

describe("useCerrarSesion", () => {
  it("cierra la sesión en el servidor y recarga la página en el inicio de la tienda", async () => {
    const fetch = simularRespuestas({ status: 204 });
    renderConProveedores(<BotonSalir />);

    await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    // La carga completa descarta todo lo de la persona que salió, también las pantallas ocultas.
    await waitFor(() => expect(recargarEn).toHaveBeenCalledWith("/"));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("/api/auth/cerrar-sesion");
  });

  it("si la sesión ya había vencido, el resultado es el mismo", async () => {
    simularRespuestas(errorDelServidor(401, { codigo: "NO_AUTENTICADO" }));
    renderConProveedores(<BotonSalir />);

    await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    await waitFor(() => expect(recargarEn).toHaveBeenCalledWith("/"));
  });
});
