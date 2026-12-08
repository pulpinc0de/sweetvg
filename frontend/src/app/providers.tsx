"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { CarritoLateralProvider } from "@/components/carrito/CarritoLateral";
import { ErrorDeApi } from "@/lib/errores";

let clienteDelNavegador: QueryClient | undefined;

function crearCliente(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Un error de permisos o de sesión no se arregla repitiendo la consulta.
        retry: (intentos, error) =>
          !(error instanceof ErrorDeApi && error.status < 500) && intentos < 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}

function obtenerCliente(): QueryClient {
  // En el servidor cada pedido tiene el suyo; en el navegador se reutiliza el mismo.
  if (typeof window === "undefined") return crearCliente();
  clienteDelNavegador ??= crearCliente();
  return clienteDelNavegador;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={obtenerCliente()}>
      <CarritoLateralProvider>{children}</CarritoLateralProvider>
    </QueryClientProvider>
  );
}
