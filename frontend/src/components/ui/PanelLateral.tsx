"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";

interface Props {
  abierto: boolean;
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}

/**
 * Panel que se despliega desde el lateral derecho (por ejemplo, el carrito). Usa el elemento
 * nativo `<dialog>`, como `Dialogo`: el navegador se ocupa del foco, de la tecla Esc y de tapar
 * el resto de la pantalla. Un `Dialogo` de confirmación puede abrirse encima.
 */
export function PanelLateral({ abierto, titulo, alCerrar, children }: Props) {
  const referencia = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const panel = referencia.current!;
    if (abierto && !panel.open) panel.showModal();
    if (!abierto && panel.open) panel.close();
  }, [abierto]);

  useEffect(() => {
    const panel = referencia.current;
    return () => {
      if (panel?.open) panel.close();
    };
  }, []);

  return (
    <dialog
      ref={referencia}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      onClick={(evento) => {
        // Un clic en el fondo oscuro (no en el panel) lo cierra.
        if (evento.target === referencia.current) alCerrar();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(30rem,100%)] max-w-none overflow-hidden border-l border-border bg-background p-0 text-ink shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-right motion-safe:duration-300"
    >
      {abierto && (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <h2 id={idTitulo} className="font-serif text-3xl">
              {titulo}
            </h2>
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-input bg-card text-terracotta-text hover:bg-secondary"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </header>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-8">{children}</div>
        </div>
      )}
    </dialog>
  );
}
