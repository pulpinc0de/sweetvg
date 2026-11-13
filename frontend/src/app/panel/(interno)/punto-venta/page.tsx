import type { Metadata } from "next";
import { PuntoDeVenta } from "@/components/punto-venta/PuntoDeVenta";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Punto de venta · Panel SweetVG" };

export default function PaginaPuntoDeVenta() {
  return <PuntoDeVenta />;
}
