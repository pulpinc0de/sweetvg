import type { Metadata } from "next";
import { ListadoInsumos } from "@/components/insumos/ListadoInsumos";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Insumos · Panel SweetVG" };

export default function Insumos() {
  return <ListadoInsumos />;
}
