"use client";

import { useState } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";

const BOTON =
  "inline-flex size-11 items-center justify-center rounded-full border border-input bg-card text-xl font-semibold text-ink hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50";

interface Props {
  valor: number;
  /** Se llama al tocar − o +, y al terminar de escribir una cantidad. */
  alCambiar: (cantidad: number) => void;
  /** A qué producto corresponde, para los lectores de pantalla. */
  etiqueta: string;
  /** Con 0 el selector deja llegar a cero (el carrito lo usa para preguntar si se saca el producto). */
  minimo?: number;
  maximo?: number;
  deshabilitado?: boolean;
}

/** Cantidad con botones − y + y un campo para escribirla. Solo acota; las reglas las decide el servidor. */
export function SelectorCantidad({
  valor,
  alCambiar,
  etiqueta,
  minimo = 1,
  maximo = 999,
  deshabilitado = false,
}: Props) {
  // Lo que se está escribiendo. Mientras es null, se muestra el valor que llegó.
  const [escrito, setEscrito] = useState<string | null>(null);

  function confirmarEscrito() {
    if (escrito === null) return;
    const numero = Number(escrito);
    setEscrito(null);
    if (escrito.trim() === "" || !Number.isInteger(numero)) return;
    const acotado = Math.min(Math.max(numero, minimo), maximo);
    if (acotado !== valor) alCambiar(acotado);
  }

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={`Cantidad de ${etiqueta}`}>
      <button
        type="button"
        className={BOTON}
        aria-label={`Descontar una unidad de ${etiqueta}`}
        disabled={deshabilitado || valor <= minimo}
        onClick={() => alCambiar(valor - 1)}
      >
        −
      </button>
      <span className="relative inline-flex">
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Cantidad de ${etiqueta}`}
          // Sin foco, el número lo dibuja el contador de encima; al escribir, se ve el campo.
          className="peer min-h-11 w-14 rounded-xl border border-input bg-card px-2 text-center text-transparent caret-ink focus:text-ink disabled:bg-muted disabled:opacity-70"
          value={escrito ?? String(valor)}
          disabled={deshabilitado}
          onChange={(evento) => setEscrito(evento.target.value.replace(/\D/g, "").slice(0, 3))}
          onBlur={confirmarEscrito}
          onKeyDown={(evento) => {
            if (evento.key === "Enter") {
              evento.preventDefault();
              confirmarEscrito();
            }
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-ink peer-focus:hidden"
        >
          <NumberTicker valor={valor} />
        </span>
      </span>
      <button
        type="button"
        className={BOTON}
        aria-label={`Agregar una unidad de ${etiqueta}`}
        disabled={deshabilitado || valor >= maximo}
        onClick={() => alCambiar(valor + 1)}
      >
        +
      </button>
    </div>
  );
}
