import type { Metadata } from "next";
import { Suspense } from "react";
import { ReenviarSolicitudPorRuta } from "@/components/solicitudes/ReenviarSolicitud";
import { Cargando } from "@/components/ui/Estados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Reenviar tu solicitud · SweetVG" };

export default function PaginaReenviarSolicitud() {
  return (
    <section aria-labelledby="titulo-reenviar" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-reenviar" className="font-serif text-3xl">
          Reenviá tu solicitud
        </h1>
        <p className="text-ink-soft">
          No pudimos responderla a tiempo. Revisá los datos y enviala de nuevo: te vamos a responder
          lo antes posible.
        </p>
      </header>
      <Suspense fallback={<Cargando texto="Preparando tu solicitud…" />}>
        <ReenviarSolicitudPorRuta />
      </Suspense>
    </section>
  );
}
