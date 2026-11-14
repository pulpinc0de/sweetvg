import type { Metadata } from "next";
import { Suspense } from "react";
import { FichaInsumoPorRuta } from "@/components/insumos/FichaInsumo";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Ficha de insumo · Panel SweetVG" };

export default function FichaDeInsumo() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la ficha…" />}>
      <FichaInsumoPorRuta />
    </Suspense>
  );
}
