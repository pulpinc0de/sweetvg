import type { Metadata } from "next";
import Link from "next/link";
import { AltaDeProveedor } from "@/components/proveedores/AltaDeProveedor";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Nuevo proveedor · Panel SweetVG" };

export default function NuevoProveedor() {
  return (
    <section className="flex flex-col gap-6">
      <Link href="/panel/proveedores" className="text-sm font-semibold text-terracotta-text hover:underline">
        ← Volver a proveedores
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Registrar proveedor</h1>
        <p className="text-ink-soft">El nombre, el correo y el teléfono son obligatorios.</p>
      </header>
      <AltaDeProveedor />
    </section>
  );
}
