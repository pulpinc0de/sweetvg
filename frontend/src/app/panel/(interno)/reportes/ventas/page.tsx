import type { Metadata } from "next";
import { ReporteVentas } from "@/components/reportes/ReporteVentas";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Reporte de ventas · Panel SweetVG" };

export default function PaginaReporteVentas() {
  return <ReporteVentas />;
}
