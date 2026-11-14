import type { Metadata } from "next";
import { ActualizarPrecios } from "@/components/productos/ActualizarPrecios";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Actualizar precios · Panel SweetVG" };

export default function PaginaActualizarPrecios() {
  return <ActualizarPrecios />;
}
