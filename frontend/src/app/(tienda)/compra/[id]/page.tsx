import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultadoCompraPorRuta } from "@/components/compras/ResultadoCompra";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Tu compra · SweetVG" };

export default function PaginaCompra() {
  return (
    <Suspense fallback={<Cargando texto="Buscando tu compra…" />}>
      <ResultadoCompraPorRuta />
    </Suspense>
  );
}
