import type { Metadata } from "next";
import { PeriodosNoLaborables } from "@/components/periodos/PeriodosNoLaborables";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Días no laborables · Panel SweetVG" };

export default function DiasNoLaborables() {
  return <PeriodosNoLaborables />;
}
