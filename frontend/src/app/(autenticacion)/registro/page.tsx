import type { Metadata } from "next";
import { FormularioRegistro } from "@/components/auth/FormularioRegistro";

export const metadata: Metadata = { title: "Crear cuenta · SweetVG" };

export default function Registro() {
  return <FormularioRegistro />;
}
