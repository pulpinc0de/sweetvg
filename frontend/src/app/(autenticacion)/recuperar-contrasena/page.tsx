import type { Metadata } from "next";
import { FormularioRecuperar } from "@/components/auth/FormularioRecuperar";

export const metadata: Metadata = { title: "Recuperar contraseña · SweetVG" };

export default function RecuperarContrasena() {
  return <FormularioRecuperar />;
}
