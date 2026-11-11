import type { Metadata } from "next";
import { FormularioSolicitud } from "@/components/solicitudes/FormularioSolicitud";

export const metadata: Metadata = { title: "Pedir una mesa dulce · SweetVG" };

export default function PedirMesaDulce() {
  return (
    <section aria-labelledby="titulo-pedir-mesa" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-pedir-mesa" className="font-serif text-3xl">
          Armá tu mesa dulce
        </h1>
        <p className="text-ink-soft">
          Elegí los productos y las cantidades. Nosotros revisamos tu solicitud y te respondemos.
        </p>
      </header>
      <FormularioSolicitud tipoInicial="MesaDulce" />
    </section>
  );
}
