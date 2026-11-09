import type { Metadata } from "next";
import { CambioDeContrasenaDelPanel } from "@/components/panel/CambioObligatorio";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Cambiar contraseña · Panel SweetVG" };

export default function CambiarContrasenaDelPanel() {
  return <CambioDeContrasenaDelPanel />;
}
