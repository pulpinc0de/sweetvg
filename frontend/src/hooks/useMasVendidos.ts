"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { RespuestaMasVendidos } from "@/types/catalogo";

/** Los productos que más compra la gente. Sin sesión el servidor no informa precios. */
export function useMasVendidos(usuarioId: string | null, habilitada = true) {
  return useQuery({
    queryKey: ["catalogo", "mas-vendidos", usuarioId ?? "visitante"] as const,
    enabled: habilitada,
    queryFn: ({ signal }) => api<RespuestaMasVendidos>("catalogo/mas-vendidos", { signal }),
  });
}
