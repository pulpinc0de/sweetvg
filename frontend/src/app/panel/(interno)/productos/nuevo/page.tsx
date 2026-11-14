import type { Metadata } from "next";
import Link from "next/link";
import { AltaDeProducto } from "@/components/productos/AltaDeProducto";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Nuevo producto · Panel SweetVG" };

export default function NuevoProducto() {
  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/productos" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a productos
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Registrar producto</h1>
        <p className="text-ink-soft">
          Cargá la receta o los productos que lo componen: los costos se calculan solos a medida que
          completás.
        </p>
      </header>
      <AltaDeProducto />
    </section>
  );
}
