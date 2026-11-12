import type { Metadata } from "next";
import { ListadoClientes } from "@/components/clientes/ListadoClientes";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Clientes · Panel SweetVG" };

export default function Clientes() {
  return <ListadoClientes />;
}
