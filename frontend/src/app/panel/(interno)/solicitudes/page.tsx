import type { Metadata } from "next";
import { BandejaDeSolicitudes } from "@/components/gestion-solicitudes/BandejaDeSolicitudes";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Solicitudes · Panel SweetVG" };

export default function Solicitudes() {
  return <BandejaDeSolicitudes />;
}
