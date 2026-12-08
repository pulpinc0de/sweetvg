"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  CategoriaDeReporte,
  DetalleSolicitudCotizacion,
  EvolucionRentabilidad,
  FiltrosHistorialCotizaciones,
  FiltrosReporteCampana,
  FiltrosReporteCapacidad,
  FiltrosReporteRentabilidad,
  FiltrosReporteStock,
  FiltrosReporteVentas,
  HistorialCotizaciones,
  ProductoDeReporte,
  ProveedorDeReporte,
  ReporteCampana,
  ReporteCapacidad,
  ReporteRentabilidad,
  ReporteStock,
  ReporteVentas,
  VentasDelInicio,
} from "@/types/reportes";

type Filtros = Record<string, string | boolean>;

/** Los filtros como parámetros de la dirección; los vacíos (y los `false`) no se mandan. */
function armarConsulta(filtros: Filtros): string {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor) parametros.set(clave, String(valor));
  }
  return parametros.toString();
}

function consultarReporte<T>(ruta: string, filtros: Filtros) {
  return {
    queryKey: ["reportes", ruta, filtros],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api<T>(`reportes/${ruta}?${armarConsulta(filtros)}`, { signal }),
    placeholderData: keepPreviousData,
  };
}

/** Las ventas recientes del inicio del panel (solo el Administrador). */
export function useVentasDelInicio() {
  return useQuery({
    queryKey: ["reportes", "resumen-inicio"] as const,
    queryFn: ({ signal }) => api<VentasDelInicio>("reportes/resumen-inicio", { signal }),
  });
}

/** La ganancia mes a mes: todo, una categoría o las tortas (`parte`). */
export function useEvolucionRentabilidad(meses: number, parte: string) {
  return useQuery(
    consultarReporte<EvolucionRentabilidad>("rentabilidad/mensual", { meses: String(meses), parte }),
  );
}

export function useReporteVentas(filtros: FiltrosReporteVentas) {
  return useQuery(consultarReporte<ReporteVentas>("ventas", { ...filtros }));
}

export function useReporteCapacidad(filtros: FiltrosReporteCapacidad) {
  return useQuery(consultarReporte<ReporteCapacidad>("pedidos-capacidad", { ...filtros }));
}

export function useReporteStock(filtros: FiltrosReporteStock) {
  return useQuery(consultarReporte<ReporteStock>("stock-insumos", { ...filtros }));
}

export function useHistorialCotizaciones(filtros: FiltrosHistorialCotizaciones) {
  return useQuery(consultarReporte<HistorialCotizaciones>("solicitudes-cotizacion", { ...filtros }));
}

export function useReporteRentabilidad(filtros: FiltrosReporteRentabilidad) {
  return useQuery(consultarReporte<ReporteRentabilidad>("rentabilidad", { ...filtros }));
}

export function useReporteCampana(filtros: FiltrosReporteCampana) {
  return useQuery(consultarReporte<ReporteCampana>("campana-reactivacion", { ...filtros }));
}

export function useProductosDeReporte() {
  return useQuery({
    queryKey: ["reportes", "productos"],
    queryFn: ({ signal }) => api<ProductoDeReporte[]>("reportes/productos", { signal }),
  });
}

export function useDetalleCotizacion(id: string | null) {
  return useQuery({
    queryKey: ["reportes", "solicitudes-cotizacion", "detalle", id],
    queryFn: ({ signal }) =>
      api<DetalleSolicitudCotizacion>(`reportes/solicitudes-cotizacion/${id}`, { signal }),
    enabled: id !== null,
    // El enlace al PDF vence: se pide de nuevo cada vez que se abre el detalle.
    staleTime: 0,
  });
}

export function useCategoriasDeReporte() {
  return useQuery({
    queryKey: ["reportes", "categorias"],
    queryFn: ({ signal }) => api<CategoriaDeReporte[]>("reportes/categorias", { signal }),
  });
}

export function useProveedoresDeReporte() {
  return useQuery({
    queryKey: ["reportes", "proveedores"],
    queryFn: ({ signal }) => api<ProveedorDeReporte[]>("reportes/proveedores", { signal }),
  });
}

/** Dirección del archivo de un reporte (lo baja el navegador a través del proxy). */
export function rutaDeArchivo(ruta: string, filtros: Filtros, formato: "pdf" | "excel"): string {
  const consulta = armarConsulta(filtros);
  return `/api/reportes/${ruta}/${formato}${consulta ? `?${consulta}` : ""}`;
}

/** Dirección del archivo del reporte de ventas. */
export function rutaDeExportacion(filtros: FiltrosReporteVentas, formato: "pdf" | "excel"): string {
  return rutaDeArchivo("ventas", { ...filtros }, formato);
}
