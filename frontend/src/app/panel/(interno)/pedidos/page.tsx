import type { Metadata } from "next";
import { AgendaDePedidos } from "@/components/pedidos/AgendaDePedidos";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Agenda de pedidos · Panel SweetVG" };

export default function Pedidos() {
  return <AgendaDePedidos />;
}
