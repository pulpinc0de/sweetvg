import type { Metadata } from "next";
import { NuevoPedidoPresencial } from "@/components/pedidos-presenciales/NuevoPedidoPresencial";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Nuevo pedido en el local · Panel SweetVG" };

export default function NuevoPedido() {
  return <NuevoPedidoPresencial />;
}
