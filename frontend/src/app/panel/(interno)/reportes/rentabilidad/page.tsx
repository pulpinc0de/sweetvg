import type { Metadata } from "next";
import { ReporteRentabilidad } from "@/components/reportes/ReporteRentabilidad";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Rentabilidad por producto · Panel SweetVG" };

export default function PaginaReporteRentabilidad() {
  return <ReporteRentabilidad />;
}
