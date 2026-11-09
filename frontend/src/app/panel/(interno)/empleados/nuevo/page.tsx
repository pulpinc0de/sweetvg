import type { Metadata } from "next";
import Link from "next/link";
import { FormularioNuevoEmpleado } from "@/components/empleados/FormulariosEmpleado";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Nuevo usuario · Panel SweetVG" };

export default function NuevoUsuario() {
  return (
    <section className="flex flex-col gap-6">
      <Link
        href="/panel/empleados"
        className="text-sm font-semibold text-terracotta-text hover:underline"
      >
        ← Volver al listado
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Nuevo empleado</h1>
        <p className="text-ink-soft">Cargá los datos de la persona y elegí su contraseña provisoria.</p>
      </header>
      <FormularioNuevoEmpleado />
    </section>
  );
}
