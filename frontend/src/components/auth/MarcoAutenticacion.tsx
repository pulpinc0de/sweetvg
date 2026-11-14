import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

/** Pantalla centrada con el logo y una tarjeta: ingreso, registro y recuperación de contraseña. */
export function MarcoAutenticacion({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-4 py-10">
      <Logo tamano="grande" />
      <main className="mt-8 w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-sm md:p-8">
        {children}
      </main>
    </div>
  );
}

export function TituloDePantalla({ children, descripcion }: { children: string; descripcion?: string }) {
  return (
    <header className="mb-6 flex flex-col gap-2">
      <h1 className="font-serif text-3xl">{children}</h1>
      {descripcion && <p className="text-ink-soft">{descripcion}</p>}
    </header>
  );
}
