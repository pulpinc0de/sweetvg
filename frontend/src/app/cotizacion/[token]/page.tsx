import type { Metadata } from "next";
import { Suspense } from "react";
import { CotizacionProveedorPorRuta } from "@/components/cotizaciones/CotizacionProveedor";
import { Cargando } from "@/components/ui/Estados";

// Cada enlace es distinto: no hay nada que mostrar antes de leerlo.
export const instant = false;

export const metadata: Metadata = {
  title: "Solicitud de cotización · SweetVG",
  // El enlace es privado de cada proveedor: no se indexa.
  robots: { index: false, follow: false },
};

export default function CotizacionDeProveedor() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la solicitud de cotización…" />}>
      <CotizacionProveedorPorRuta />
    </Suspense>
  );
}
