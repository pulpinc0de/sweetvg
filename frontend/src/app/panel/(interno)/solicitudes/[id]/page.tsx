import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalleDeSolicitudPorRuta } from "@/components/gestion-solicitudes/DetalleDeSolicitudNegocio";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Solicitud · Panel SweetVG" };

export default function Solicitud() {
  return (
    <Suspense fallback={<Cargando texto="Buscando la solicitud…" />}>
      <DetalleDeSolicitudPorRuta />
    </Suspense>
  );
}
