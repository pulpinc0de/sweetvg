import Image from "next/image";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";

/**
 * Pantalla de ingreso, registro y recuperación de contraseña. De fondo, una foto de la vidriera
 * con una capa oscura; encima, un panel cuadrado: el formulario (beige, más ancho) a la izquierda
 * y la misma foto, sin la capa, a la derecha (que no se muestra en pantallas angostas).
 */
export function MarcoAutenticacion({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen items-center justify-center px-4 py-10">
      <Image src="/fondo-ingreso.jpg" alt="" fill priority unoptimized aria-hidden="true" className="-z-20 object-cover" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-cafe-noir/60" />

      <div className="grid w-full max-w-5xl shadow-2xl md:grid-cols-[3fr_2fr]">
        <main className="formulario-auth flex flex-col gap-5 p-8 md:px-12 md:py-9">
          <Logo />
          <div>{children}</div>
        </main>
        <div className="relative hidden md:block">
          <Image
            src="/fondo-ingreso.jpg"
            alt="Croissants y tarta de frambuesas de la vidriera de SweetVG"
            fill
            unoptimized
            sizes="40vw"
            className="object-cover object-[55%_50%]"
          />
        </div>
      </div>
    </div>
  );
}

export function TituloDePantalla({ children, descripcion }: { children: string; descripcion?: string }) {
  return (
    <header className="mb-4 flex flex-col gap-1.5">
      <span aria-hidden="true" className="h-1 w-10 bg-oliva" />
      <h1 className="font-serif text-3xl">{children}</h1>
      {descripcion && <p className="text-ink-soft">{descripcion}</p>}
    </header>
  );
}
