import type { Metadata } from "next";
import { ReporteCapacidad } from "@/components/reportes/ReporteCapacidad";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Estado de pedidos y capacidad · Panel SweetVG" };

export default function PaginaReporteCapacidad() {
  return <ReporteCapacidad />;
}
