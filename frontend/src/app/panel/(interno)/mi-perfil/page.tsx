import type { Metadata } from "next";
import { MiPerfilPanel } from "@/components/panel/MiPerfilPanel";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Mi perfil · Panel SweetVG" };

export default function PaginaMiPerfil() {
  return <MiPerfilPanel />;
}
