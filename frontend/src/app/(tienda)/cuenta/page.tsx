import type { Metadata } from "next";
import { MiPerfil } from "@/components/tienda/MiPerfil";

export const metadata: Metadata = { title: "Mi perfil · SweetVG" };

export default function PaginaMiPerfil() {
  return <MiPerfil />;
}
