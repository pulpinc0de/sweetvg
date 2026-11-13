import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalleDeVentaPorRuta } from "@/components/punto-venta/DetalleDeVenta";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Venta · Panel SweetVG" };

export default function Venta() {
  return (
    <Suspense fallback={<Cargando texto="Buscando la venta…" />}>
      <DetalleDeVentaPorRuta />
    </Suspense>
  );
}
