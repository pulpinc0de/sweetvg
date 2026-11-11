"use client";

import Link from "next/link";
import { useSesion } from "@/hooks/useSesion";

export function InicioDelPanel() {
  const { data: perfil } = useSesion();
  if (!perfil) return null;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Hola, {perfil.nombre}</h1>
        <p className="text-ink-soft">Bienvenida/o al panel interno de SweetVG.</p>
      </header>

      {perfil.rol === "Administrador" ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          <li>
            <Link
              href="/panel/empleados"
              className="flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta"
            >
              <span className="font-serif text-xl">Usuarios</span>
              <span className="text-sm text-ink-soft">
                Dar de alta, modificar, desactivar y reactivar las cuentas del personal.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/panel/parametros"
              className="flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta"
            >
              <span className="font-serif text-xl">Parámetros</span>
              <span className="text-sm text-ink-soft">
                Plazos, precios, capacidad, alertas y descuentos del sistema.
              </span>
            </Link>
          </li>
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong bg-paper p-5 text-ink-soft">
          Las demás secciones del panel se van a ir habilitando a medida que estén listas.
        </p>
      )}
    </section>
  );
}
