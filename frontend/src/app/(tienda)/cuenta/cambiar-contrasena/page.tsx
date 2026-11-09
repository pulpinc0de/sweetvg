import type { Metadata } from "next";
import { FormularioCambiarContrasena } from "@/components/auth/FormularioCambiarContrasena";

export const metadata: Metadata = { title: "Cambiar contraseña · SweetVG" };

export default function CambiarContrasena() {
  return (
    <section className="mx-auto flex max-w-md flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl">Cambiar contraseña</h1>
        <p className="text-ink-soft">
          Por seguridad, al cambiarla se cierran tus sesiones abiertas en otros dispositivos.
        </p>
      </header>
      <FormularioCambiarContrasena />
    </section>
  );
}
