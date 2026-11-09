import type { Metadata } from "next";
import { Suspense } from "react";
import { FichaPorRuta } from "@/components/empleados/FichaEmpleado";
import { Cargando } from "@/components/ui/Estados";

export const metadata: Metadata = { title: "Ficha de usuario · Panel SweetVG" };

export default function FichaDeUsuario() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la ficha…" />}>
      <FichaPorRuta />
    </Suspense>
  );
}
