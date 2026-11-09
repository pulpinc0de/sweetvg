import type { Metadata } from "next";
import { CambioDeContrasenaDelPanel } from "@/components/panel/CambioObligatorio";

export const metadata: Metadata = { title: "Cambiar contraseña · Panel SweetVG" };

export default function CambiarContrasenaDelPanel() {
  return <CambioDeContrasenaDelPanel />;
}
