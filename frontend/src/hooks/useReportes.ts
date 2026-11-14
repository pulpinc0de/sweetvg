"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CategoriaDeReporte, FiltrosReporteVentas, ReporteVentas } from "@/types/reportes";

function armarConsulta(filtros: FiltrosReporteVentas): string {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor) parametros.set(clave, valor);
  }
  return parametros.toString();
}

export function useReporteVentas(filtros: FiltrosReporteVentas) {
  return useQuery({
    queryKey: ["reportes", "ventas", filtros],
    queryFn: ({ signal }) => api<ReporteVentas>(`reportes/ventas?${armarConsulta(filtros)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useCategoriasDeReporte() {
  return useQuery({
    queryKey: ["reportes", "categorias"],
    queryFn: ({ signal }) => api<CategoriaDeReporte[]>("reportes/categorias", { signal }),
  });
}

/** Dirección del archivo del reporte (lo baja el navegador a través del proxy). */
export function rutaDeExportacion(filtros: FiltrosReporteVentas, formato: "pdf" | "excel"): string {
  const consulta = armarConsulta(filtros);
  return `/api/reportes/ventas/${formato}${consulta ? `?${consulta}` : ""}`;
}
