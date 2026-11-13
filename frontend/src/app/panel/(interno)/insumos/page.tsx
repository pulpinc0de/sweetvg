import type { Metadata } from "next";
import { Suspense } from "react";
import { ListadoInsumos } from "@/components/insumos/ListadoInsumos";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Insumos · Panel SweetVG" };

export default function Insumos() {
  // El listado lee el filtro de la dirección (?bajoStock=1): va dentro de Suspense.
  return (
    <Suspense fallback={<Cargando texto="Cargando los insumos…" />}>
      <ListadoInsumos />
    </Suspense>
  );
}
