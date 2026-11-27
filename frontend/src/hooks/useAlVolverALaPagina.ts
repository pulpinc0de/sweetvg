"use client";

import { useEffect, useRef } from "react";

/**
 * Avisa cuando el navegador restaura la página desde su memoria al tocar "atrás" (por ejemplo, al
 * volver de MercadoPago sin pagar). En ese caso la página no se vuelve a cargar: vuelve tal como
 * quedó, con el botón "Yendo a MercadoPago…" cargando para siempre. Con este aviso, la pantalla
 * deja ese estado y el cliente puede seguir.
 */
export function useAlVolverALaPagina(alVolver: () => void): void {
  const ultimo = useRef(alVolver);
  useEffect(() => {
    ultimo.current = alVolver;
  });

  useEffect(() => {
    function alMostrar(evento: PageTransitionEvent) {
      if (evento.persisted) ultimo.current();
    }
    window.addEventListener("pageshow", alMostrar);
    return () => window.removeEventListener("pageshow", alMostrar);
  }, []);
}
