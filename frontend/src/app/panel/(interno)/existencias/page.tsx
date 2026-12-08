import type { Metadata } from "next";
import { Existencias } from "@/components/insumos/Existencias";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Existencias · Panel SweetVG" };

export default function PaginaExistencias() {
  return <Existencias />;
}
