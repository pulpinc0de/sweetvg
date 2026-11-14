import type { Metadata } from "next";
import { ReporteStockYCotizaciones } from "@/components/reportes/ReporteStockYCotizaciones";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Stock de insumos y cotizaciones · Panel SweetVG" };

export default function PaginaReporteStock() {
  return <ReporteStockYCotizaciones />;
}
