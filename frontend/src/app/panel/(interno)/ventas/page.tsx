import type { Metadata } from "next";
import { Ventas as SeccionVentas } from "@/components/punto-venta/Ventas";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Ventas · Panel SweetVG" };

export default function Ventas() {
  return <SeccionVentas />;
}
