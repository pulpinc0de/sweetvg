"use client";

import { useEffect, useState } from "react";

const ESPERA_AL_ESCRIBIR_MS = 400;

/** Devuelve el valor recién cuando dejó de cambiar un instante (para no consultar con cada tecla). */
export function useConEspera<T>(valor: T, espera = ESPERA_AL_ESCRIBIR_MS): T {
  const [conEspera, setConEspera] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setConEspera(valor), espera);
    return () => clearTimeout(temporizador);
  }, [valor, espera]);
  return conEspera;
}
