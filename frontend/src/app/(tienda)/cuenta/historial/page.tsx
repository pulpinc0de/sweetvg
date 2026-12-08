import type { Metadata } from "next";
import { HistorialDeCompras } from "@/components/compras/HistorialDeCompras";

export const metadata: Metadata = { title: "Historial de compras · SweetVG" };

export default function PaginaHistorial() {
  return (
    <section aria-labelledby="titulo-historial" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-historial" className="font-serif text-3xl">
          Historial de compras
        </h1>
        <p className="text-beige/80">Tus compras ya retiradas, de la más reciente a la más antigua.</p>
      </header>
      <HistorialDeCompras />
    </section>
  );
}
