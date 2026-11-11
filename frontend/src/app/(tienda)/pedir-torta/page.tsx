import type { Metadata } from "next";
import { FormularioSolicitud } from "@/components/solicitudes/FormularioSolicitud";

export const metadata: Metadata = {
  title: "Pedir una torta personalizada · SweetVG",
};

export default function PedirTorta() {
  return (
    <section aria-labelledby="titulo-pedir-torta" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-pedir-torta" className="font-serif text-3xl">
          Pedí tu torta personalizada
        </h1>
        <p className="text-ink-soft">
          Armá tu torta por pisos y, si querés, sumale una mesa dulce. Nosotros revisamos tu
          solicitud y te respondemos con el precio final.
        </p>
      </header>
      <FormularioSolicitud tipoInicial="Torta" />
    </section>
  );
}
