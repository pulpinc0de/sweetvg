import type { Metadata } from "next";
import { Suspense } from "react";
import { FichaPorRuta } from "@/components/empleados/FichaEmpleado";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Ficha de usuario · Panel SweetVG" };

export default function FichaDeUsuario() {
  return (
    <Suspense fallback={<Cargando texto="Cargando la ficha…" />}>
      <FichaPorRuta />
    </Suspense>
  );
}
