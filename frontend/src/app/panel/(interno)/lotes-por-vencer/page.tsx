import type { Metadata } from "next";
import { LotesPorVencer } from "@/components/insumos/LotesPorVencer";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Lotes próximos a vencer · Panel SweetVG" };

export default function PaginaLotesPorVencer() {
  return <LotesPorVencer />;
}
