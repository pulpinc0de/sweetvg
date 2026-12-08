import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useAlVolverALaPagina } from "./useAlVolverALaPagina";
import { useCliente } from "./useClientes";

const envoltura = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe("hooks compartidos", () => {
  it("sin cliente elegido no consulta nada", () => {
    const { result } = renderHook(() => useCliente(null), { wrapper: envoltura });

    expect(result.current.fetchStatus).toBe("idle");
  });

  it("solo avisa cuando la página se restaura al volver", () => {
    const alVolver = vi.fn();
    renderHook(() => useAlVolverALaPagina(alVolver));
    const mostrar = (persisted: boolean) =>
      window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));

    mostrar(false);
    expect(alVolver).not.toHaveBeenCalled();
    mostrar(true);
    expect(alVolver).toHaveBeenCalledTimes(1);
  });
});
