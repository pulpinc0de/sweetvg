import type { Metadata } from "next";
import { BuscarPedidos } from "@/components/pedidos/BuscarPedidos";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Buscar pedido · Panel SweetVG" };

export default function BuscarPedido() {
  return <BuscarPedidos />;
}
