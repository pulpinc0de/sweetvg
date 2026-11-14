import type { Metadata } from "next";
import Link from "next/link";
import { AltaDeInsumo } from "@/components/insumos/AltaDeInsumo";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Nuevo insumo · Panel SweetVG" };

export default function NuevoInsumo() {
  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/insumos" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a insumos
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Registrar insumo</h1>
        <p className="text-ink-soft">El nombre y la unidad de medida son obligatorios.</p>
      </header>
      <AltaDeInsumo />
    </section>
  );
}
