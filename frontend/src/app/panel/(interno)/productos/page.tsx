import type { Metadata } from "next";
import { ListadoProductos } from "@/components/productos/ListadoProductos";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Productos · Panel SweetVG" };

export default function Productos() {
  return <ListadoProductos />;
}
