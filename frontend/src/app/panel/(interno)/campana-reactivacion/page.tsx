import type { Metadata } from "next";
import { ConfiguracionCampana } from "@/components/campana/ConfiguracionCampana";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Campaña de reactivación · Panel SweetVG" };

export default function PaginaCampanaReactivacion() {
  return <ConfiguracionCampana />;
}
