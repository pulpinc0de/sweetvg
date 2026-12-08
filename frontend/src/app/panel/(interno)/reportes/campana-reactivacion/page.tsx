import type { Metadata } from "next";
import { ReporteCampana } from "@/components/reportes/ReporteCampana";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Efectividad de la campaña · Panel SweetVG" };

export default function PaginaReporteCampana() {
  return <ReporteCampana />;
}
