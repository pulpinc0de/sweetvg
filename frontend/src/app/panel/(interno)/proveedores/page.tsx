import type { Metadata } from "next";
import { ListadoProveedores } from "@/components/proveedores/ListadoProveedores";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Proveedores · Panel SweetVG" };

export default function Proveedores() {
  return <ListadoProveedores />;
}
