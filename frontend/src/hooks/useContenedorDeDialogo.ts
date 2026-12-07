import { useCallback, useRef, useState } from "react";

/**
 * Un desplegable que se abre dentro de un cuadro modal (como el carrito) tiene que dibujarse
 * dentro de ese mismo cuadro: lo que queda afuera de un modal no responde a los clics.
 * Se pone `referencia` en el botón que lo abre y se llama a `alAbrir` cuando se abre.
 */
export function useContenedorDeDialogo<T extends HTMLElement>() {
  const referencia = useRef<T>(null);
  const [contenedor, setContenedor] = useState<HTMLElement | null>(null);
  const alAbrir = useCallback(() => setContenedor(referencia.current?.closest("dialog") ?? null), []);
  return { referencia, contenedor, alAbrir };
}
