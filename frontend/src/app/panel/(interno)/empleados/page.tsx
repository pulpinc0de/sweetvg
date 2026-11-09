import type { Metadata } from "next";
import { ListadoEmpleados } from "@/components/empleados/ListadoEmpleados";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Usuarios · Panel SweetVG" };

export default function Usuarios() {
  return <ListadoEmpleados />;
}
