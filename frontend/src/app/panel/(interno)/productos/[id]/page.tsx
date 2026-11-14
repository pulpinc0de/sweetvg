import type { Metadata } from "next";
import { Suspense } from "react";
import { FichaProductoPorRuta } from "@/components/productos/FichaProducto";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Ficha de producto · Panel SweetVG" };

export default function FichaDeProducto() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la ficha…" />}>
      <FichaProductoPorRuta />
    </Suspense>
  );
}
