import type { Metadata } from "next";
import { Suspense } from "react";
import { DetalleDePedidoPorRuta } from "@/components/solicitudes/DetalleDePedido";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Tu pedido · SweetVG" };

export default function PaginaPedido() {
  return (
    <Suspense fallback={<Cargando texto="Buscando tu pedido…" />}>
      <DetalleDePedidoPorRuta />
    </Suspense>
  );
}
