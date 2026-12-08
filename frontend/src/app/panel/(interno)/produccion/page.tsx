import type { Metadata } from "next";
import { AgendaDeProduccion } from "@/components/pedidos/AgendaDeProduccion";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Agenda de producción · Panel SweetVG" };

export default function Produccion() {
  return <AgendaDeProduccion />;
}
