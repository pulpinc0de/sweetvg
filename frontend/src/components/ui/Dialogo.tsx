"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

interface Props {
  abierto: boolean;
  titulo: string;
  alCerrar: () => void;
  /** Mientras hay una acción en curso no se puede cerrar con Esc ni haciendo clic afuera. */
  bloqueado?: boolean;
  children: ReactNode;
}

/**
 * Diálogo de confirmación con el elemento nativo `<dialog>`: el navegador se ocupa del foco,
 * de la tecla Esc y de tapar el resto de la pantalla.
 */
export function Dialogo({ abierto, titulo, alCerrar, bloqueado = false, children }: Props) {
  const referencia = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    // El elemento ya existe cuando corre el efecto.
    const dialogo = referencia.current!;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  // Next.js no desmonta la pantalla anterior al navegar: la deja oculta para conservar su estado.
  // Si el diálogo siguiera abierto ahí, el modal bloquearía la pantalla nueva. Al ocultarse (o
  // desmontarse) se cierra; si se vuelve a esa pantalla, el efecto de arriba lo reabre si corresponde.
  useEffect(() => {
    const dialogo = referencia.current;
    return () => {
      if (dialogo?.open) dialogo.close();
    };
  }, []);

  return (
    <dialog
      ref={referencia}
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        if (bloqueado) evento.preventDefault();
      }}
      onClose={alCerrar}
      onClick={(evento) => {
        // Un clic en el fondo (no en el contenido) cierra el diálogo.
        if (evento.target === referencia.current && !bloqueado) alCerrar();
      }}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-3xl border border-border bg-card p-0 text-ink shadow-xl"
    >
      {abierto && (
        <div className="flex flex-col gap-4 p-6">
          <h2 id={idTitulo} className="font-serif text-2xl">
            {titulo}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
