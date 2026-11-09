import type { Metadata } from "next";
import { ListadoEmpleados } from "@/components/empleados/ListadoEmpleados";

export const metadata: Metadata = { title: "Usuarios · Panel SweetVG" };

export default function Usuarios() {
  return <ListadoEmpleados />;
}
