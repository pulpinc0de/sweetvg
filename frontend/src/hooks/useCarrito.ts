"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Carrito } from "@/types/carrito";

export const CLAVE_CARRITO = ["carrito"] as const;

/** El carrito del cliente. `habilitado` evita consultarlo cuando no hay un cliente con sesión. */
export function useCarrito(habilitado = true) {
  return useQuery({
    queryKey: CLAVE_CARRITO,
    queryFn: ({ signal }) => api<Carrito>("carrito", { signal }),
    enabled: habilitado,
  });
}

/** Cada cambio devuelve el carrito ya actualizado: se guarda tal cual, sin recalcular nada acá. */
function useActualizarCarrito() {
  const clienteDeConsultas = useQueryClient();
  return (carrito: Carrito) => clienteDeConsultas.setQueryData(CLAVE_CARRITO, carrito);
}

export function useAgregarAlCarrito() {
  const guardar = useActualizarCarrito();
  return useMutation({
    mutationFn: (datos: { modalidadId: string; cantidad: number }) =>
      api<Carrito>("carrito/items", { metodo: "POST", cuerpo: datos }),
    onSuccess: guardar,
  });
}

export function useModificarCantidad() {
  const guardar = useActualizarCarrito();
  return useMutation({
    mutationFn: ({ itemId, cantidad }: { itemId: string; cantidad: number }) =>
      api<Carrito>(`carrito/items/${itemId}`, { metodo: "PATCH", cuerpo: { cantidad } }),
    onSuccess: guardar,
  });
}

export function useQuitarDelCarrito() {
  const guardar = useActualizarCarrito();
  return useMutation({
    mutationFn: (itemId: string) => api<Carrito>(`carrito/items/${itemId}`, { metodo: "DELETE" }),
    onSuccess: guardar,
  });
}
