import type { Metadata } from "next";
import { Vidriera } from "@/components/vidriera/Vidriera";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Vidriera · Panel SweetVG" };

export default function PaginaVidriera() {
  return <Vidriera />;
}
