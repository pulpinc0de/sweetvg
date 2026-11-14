import type { Metadata } from "next";
import { Suspense } from "react";
import { HistoricoPrecios } from "@/components/historico/HistoricoPrecios";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Histórico de precios · Panel SweetVG" };

export default function PaginaHistoricoPrecios() {
  // Lee de la dirección el insumo o la presentación elegidos desde una ficha: va dentro de Suspense.
  return (
    <Suspense fallback={<Cargando texto="Cargando…" />}>
      <HistoricoPrecios />
    </Suspense>
  );
}
