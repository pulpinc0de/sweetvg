import { ArrowRight, Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/primitivos/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Nosotros · SweetVG",
  description: "La historia de SweetVG, la pastelería artesanal de Vanesa Gamón en Eldorado, Misiones.",
};

export default function Nosotros() {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-14">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-terracotta-text">SweetVG · Pastelería artesanal</p>
        <h1 className="font-serif text-4xl md:text-5xl">SweetVG, hecho con amor</h1>
        <p className="text-lg text-ink-soft">Pastelería artesanal de Vanesa Gamón · Eldorado, Misiones</p>
      </header>

      <Heart aria-hidden="true" className="size-10 text-terracotta" strokeWidth={1.4} />

      <div className="flex flex-col gap-5 text-lg leading-relaxed">
        <p className="revelar">
          Todo empezó en la cocina de casa, con una receta heredada y más ganas que certezas. Vanesa horneaba para su
          familia los domingos, y un día una torta de cumpleaños pasó de mano en mano entre los vecinos: desde entonces,
          todos querían la próxima.
        </p>
        <p className="revelar">
          Hubo madrugadas con el horno encendido, recetas que no salieron a la primera y cuadernos llenos de tachaduras.
          Cada error fue una lección, y cada lección terminó en una torta mejor. Animarse a empezar, aunque fuera en
          chiquito, fue lo que lo cambió todo.
        </p>
        <p className="revelar">
          Hoy SweetVG sigue siendo lo que fue desde el principio: una pastelería chica, hecha a mano, donde cada pedido lo
          prepara Vanesa con ingredientes elegidos uno por uno. Desde nuestra vidriera hasta una torta personalizada o
          una mesa dulce, cada preparación es una manera de acompañar tus momentos especiales.
        </p>
        <p className="revelar">
          Si algo nos enseñó este camino es que los sueños grandes empiezan en una cocina pequeña. Gracias por dejarnos
          ser parte de los tuyos.
        </p>
      </div>

      <p className="revelar font-serif text-2xl text-terracotta italic">Porque cada ocasión merece algo delicioso.</p>

      <div className="flex flex-wrap gap-3 pt-2">
        <Link
          href="/vidriera"
          className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-12 gap-2 px-6 py-2 hover:bg-terracotta-dark")}
        >
          Ver vidriera
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
        <Link
          href="/tortas"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "h-auto min-h-12 bg-card px-6 py-2 hover:bg-card/70",
          )}
        >
          Pedir mi torta
        </Link>
      </div>
    </article>
  );
}
