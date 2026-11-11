import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalleDeSolicitudPorRuta } from "@/components/solicitudes/DetalleDeSolicitud";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Tu solicitud · SweetVG" };

export default function PaginaSolicitud() {
  return (
    <Suspense fallback={<Cargando texto="Buscando tu solicitud…" />}>
      <DetalleDeSolicitudPorRuta />
    </Suspense>
  );
}
