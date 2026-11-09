"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { FiltrosCatalogo, RespuestaCatalogo } from "@/types/catalogo";

function armarConsulta(filtros: FiltrosCatalogo): string {
  const parametros = new URLSearchParams();
  if (filtros.busqueda.trim()) parametros.set("busqueda", filtros.busqueda.trim());
  if (filtros.categoriaId) parametros.set("categoriaId", filtros.categoriaId);
  const texto = parametros.toString();
  return texto ? `?${texto}` : "";
}

/** El catálogo que ve cualquier visitante. La búsqueda y el filtro los resuelve el servidor. */
export function useCatalogo(filtros: FiltrosCatalogo) {
  return useQuery({
    queryKey: ["catalogo", filtros] as const,
    queryFn: ({ signal }) => api<RespuestaCatalogo>(`catalogo${armarConsulta(filtros)}`, { signal }),
    // Al buscar o filtrar se sigue viendo lo anterior hasta que llega lo nuevo.
    placeholderData: keepPreviousData,
  });
}
