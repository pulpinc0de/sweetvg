import type { Metadata } from "next";
import { CatalogoTienda } from "@/components/catalogo/CatalogoTienda";
import { EncabezadoDeSeccion } from "@/components/sitio/EncabezadoDeSeccion";

export const metadata: Metadata = {
  title: "Vidriera · SweetVG",
  description: "Tartas, medialunas, tortas, cajas dulces y más: todo lo que hay hoy en la vidriera de SweetVG.",
};

export default function Vidriera() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10">
      <EncabezadoDeSeccion frase="Un antojo irresistible" titulo="Nuestra vidriera" nivel={1} />
      <CatalogoTienda conTitulo={false} />
    </div>
  );
}
