import type { Metadata } from "next";
import { ParametrosDelSistema } from "@/components/parametros/ParametrosDelSistema";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Parámetros · Panel SweetVG" };

export default function Parametros() {
  return <ParametrosDelSistema />;
}
