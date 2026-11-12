import type { Metadata } from "next";
import Link from "next/link";
import { AltaDeCliente } from "@/components/clientes/AltaDeCliente";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Nuevo cliente · Panel SweetVG" };

export default function NuevoCliente() {
  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/clientes" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a clientes
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Registrar cliente</h1>
        <p className="text-ink-soft">El nombre, el apellido y el teléfono son obligatorios.</p>
      </header>
      <AltaDeCliente />
    </section>
  );
}
