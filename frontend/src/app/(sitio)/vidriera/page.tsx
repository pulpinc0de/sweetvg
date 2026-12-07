import type { Metadata } from "next";
import Image from "next/image";
import { CatalogoTienda } from "@/components/catalogo/CatalogoTienda";
import { EncabezadoDeSeccion } from "@/components/sitio/EncabezadoDeSeccion";

export const metadata: Metadata = {
  title: "Vidriera · SweetVG",
  description: "Tartas, medialunas, tortas, cajas dulces y más: todo lo que hay hoy en la vidriera de SweetVG.",
};

export default function Vidriera() {
  return (
    <div className="relative isolate min-h-[70svh]">
      {/* Fondo verde oliva con un desenfoque muy leve y un velo claro para que el texto se lea. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        <Image
          src="/olive.jpg"
          alt=""
          fill
          priority
          unoptimized
          sizes="100vw"
          className="scale-105 object-cover blur-[3px]"
        />
        <div className="absolute inset-0 bg-beige/28" />
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10">
        <EncabezadoDeSeccion sobreOliva destacado frase="Un antojo irresistible" titulo="Nuestra vidriera" nivel={1} />
        <CatalogoTienda conTitulo={false} />
      </div>
    </div>
  );
}
