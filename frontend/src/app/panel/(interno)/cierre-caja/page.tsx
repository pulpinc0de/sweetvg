import type { Metadata } from "next";
import { CierreDeCaja } from "@/components/punto-venta/CierreDeCaja";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Cierre de caja · Panel SweetVG" };

export default function PaginaCierreDeCaja() {
  return <CierreDeCaja />;
}
