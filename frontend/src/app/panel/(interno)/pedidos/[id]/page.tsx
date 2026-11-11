import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalleDePedidoPorRuta } from "@/components/pedidos/DetalleDePedidoNegocio";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Pedido · Panel SweetVG" };

export default function Pedido() {
  return (
    <Suspense fallback={<Cargando texto="Buscando el pedido…" />}>
      <DetalleDePedidoPorRuta />
    </Suspense>
  );
}
