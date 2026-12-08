import type { Metadata } from "next";
import { InicioDelPanel } from "@/components/panel/InicioDelPanel";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Panel · SweetVG" };

export default function InicioPanel() {
  return <InicioDelPanel />;
}
