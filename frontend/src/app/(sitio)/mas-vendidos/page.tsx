import type { Metadata } from "next";
import { EncabezadoDeSeccion } from "@/components/sitio/EncabezadoDeSeccion";
import { ListaMasVendidos } from "@/components/sitio/ListaMasVendidos";

export const metadata: Metadata = {
  title: "Más vendidos · SweetVG",
  description: "Lo que más compran nuestros clientes en los últimos meses.",
};

export default function MasVendidos() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10">
      <EncabezadoDeSeccion frase="Los favoritos" titulo="Lo que más eligen" nivel={1} />
      <p className="-mt-4 max-w-2xl text-ink-soft">
        Los productos que más compraron nuestros clientes en los últimos tres meses.
      </p>
      <ListaMasVendidos />
    </div>
  );
}
