import type { ReactNode } from "react";
import { VideoDeIngreso } from "@/components/auth/VideoDeIngreso";
import { Logo } from "@/components/ui/Logo";

/**
 * Pantalla de ingreso, registro y recuperación de contraseña: una tarjeta partida en dos, con el
 * formulario a la izquierda y un video a la derecha (que no se muestra en pantallas angostas).
 */
export function MarcoAutenticacion({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-beige px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-card shadow-lg md:grid-cols-2">
        <main className="flex flex-col gap-8 p-6 md:p-10">
          <Logo />
          <div>{children}</div>
        </main>
        <VideoDeIngreso />
      </div>
    </div>
  );
}

export function TituloDePantalla({ children, descripcion }: { children: string; descripcion?: string }) {
  return (
    <header className="mb-6 flex flex-col gap-2">
      <span aria-hidden="true" className="h-1 w-10 rounded-full bg-oliva" />
      <h1 className="font-serif text-3xl">{children}</h1>
      {descripcion && <p className="text-ink-soft">{descripcion}</p>}
    </header>
  );
}
