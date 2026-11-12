import type { Metadata } from "next";
import { Suspense } from "react";
import { FichaPorRuta } from "@/components/clientes/FichaCliente";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Ficha de cliente · Panel SweetVG" };

export default function FichaDeCliente() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la ficha…" />}>
      <FichaPorRuta />
    </Suspense>
  );
}
