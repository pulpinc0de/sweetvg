"use client";

import { useRouter } from "next/navigation";
import { FormularioCambiarContrasena } from "@/components/auth/FormularioCambiarContrasena";
import { Alerta } from "@/components/ui/Alerta";
import { useSesion } from "@/hooks/useSesion";
import { RUTAS } from "@/lib/rutas";

/** Cambiar la contraseña en el panel. Si todavía es la provisoria, es lo único que se puede hacer. */
export function CambioDeContrasenaDelPanel() {
  const router = useRouter();
  const { data: perfil } = useSesion();

  return (
    <section className="flex max-w-md flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl">Cambiar contraseña</h1>
        <p className="text-ink-soft">
          Por seguridad, al cambiarla se cierran tus sesiones abiertas en otros dispositivos.
        </p>
      </header>
      {perfil?.cambioObligatorio && (
        <Alerta tono="info">
          Estás usando una contraseña provisoria. Elegí una propia para poder seguir usando el panel.
        </Alerta>
      )}
      <FormularioCambiarContrasena alExito={() => router.replace(RUTAS.panel.inicio)} />
    </section>
  );
}
