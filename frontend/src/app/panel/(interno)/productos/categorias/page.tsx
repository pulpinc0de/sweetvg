import type { Metadata } from "next";
import Link from "next/link";
import { Categorias } from "@/components/productos/Categorias";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Categorías · Panel SweetVG" };

export default function PaginaCategorias() {
  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/productos" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a productos
      </Link>
      <Categorias />
    </section>
  );
}
