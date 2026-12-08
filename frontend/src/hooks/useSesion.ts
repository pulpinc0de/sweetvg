"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ErrorDeApi } from "@/lib/errores";
import { recargarEn } from "@/lib/navegacion";
import { RUTAS } from "@/lib/rutas";
import type { PerfilUsuario } from "@/types/auth";

export const CLAVE_SESION = ["sesion"] as const;

/**
 * Quién tiene la sesión iniciada: el perfil que informa el backend, o `null` si no hay sesión.
 * Es la única fuente: la pantalla nunca decide por su cuenta si alguien está autenticado.
 */
export function useSesion() {
  return useQuery({
    queryKey: CLAVE_SESION,
    queryFn: async ({ signal }): Promise<PerfilUsuario | null> => {
      try {
        return await api<PerfilUsuario>("auth/yo", { signal });
      } catch (error) {
        if (error instanceof ErrorDeApi && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 60_000,
  });
}

/**
 * Después de iniciar sesión se va al destino con una carga completa de la página (como al cerrar
 * sesión): así se descartan las pantallas que Next.js había precargado sin sesión. Con una
 * navegación interna, un enlace precargado antes de ingresar (por ejemplo "Comprar torta
 * personalizada") seguía llevando a la pantalla de ingreso.
 */
export function entrarConSesion(destino: string) {
  recargarEn(destino);
}

/**
 * Cierra la sesión. Si el servidor ya la había cerrado (por ejemplo, venció), el resultado es el
 * mismo para la persona: queda sin sesión y sin datos guardados de la anterior.
 */
export function useCerrarSesion() {
  return useMutation({
    mutationFn: async () => {
      try {
        await api("auth/cerrar-sesion", { metodo: "POST" });
      } catch (error) {
        if (!(error instanceof ErrorDeApi && error.status === 401)) throw error;
      }
    },
    onSettled: () => {
      // Siempre se vuelve al inicio de la tienda con una carga completa de la página: no queda nada
      // de la persona que salió, ni en memoria ni en las pantallas que Next.js conserva ocultas
      // (por ejemplo, datos de clientes del panel). Y el encabezado se dibuja ya sin sesión.
      recargarEn(RUTAS.tienda.inicio);
    },
  });
}
