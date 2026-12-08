import { redirect } from "next/navigation";

/** Ahora es una sección de la portada: los enlaces viejos llevan hasta ahí. */
export default function Redireccion() {
  redirect("/#mas-vendidos");
}
