"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { RespuestaFavoritos } from "@/types/catalogo";

/** "Tus favoritos": lo que más compró el cliente con sesión. Lo calcula el servidor. */
export function useFavoritos(usuarioId: string | null, habilitada: boolean) {
  return useQuery({
    queryKey: ["catalogo", "favoritos", usuarioId] as const,
    enabled: habilitada && usuarioId !== null,
    queryFn: ({ signal }) => api<RespuestaFavoritos>("catalogo/favoritos", { signal }),
  });
}
