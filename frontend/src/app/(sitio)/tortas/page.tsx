import type { Metadata } from "next";
import { InvitacionTortas } from "@/components/sitio/InvitacionTortas";

export const metadata: Metadata = {
  title: "Tortas personalizadas · SweetVG",
  description: "Pedí tu torta personalizada o tu mesa dulce: contanos la fecha y cómo la imaginás.",
};

export default function Tortas() {
  return <InvitacionTortas />;
}
