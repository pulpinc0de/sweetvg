import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalleRondaPorRuta } from "@/components/cotizaciones/DetalleRonda";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Cotización · Panel SweetVG" };

export default function Cotizacion() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la cotización…" />}>
      <DetalleRondaPorRuta />
    </Suspense>
  );
}
