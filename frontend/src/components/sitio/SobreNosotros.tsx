import { Heart } from "lucide-react";
import Image from "next/image";

/** El cierre de la portada: la historia de SweetVG, con una foto al costado. */
export function SobreNosotros() {
  return (
    <section id="nosotros" aria-labelledby="titulo-nosotros" className="scroll-mt-24 bg-secondary/60 py-16">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 md:grid-cols-[1.1fr_1fr]">
        <div className="revelar flex flex-col gap-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-terracotta-text uppercase">
            <Heart aria-hidden="true" className="size-4 text-terracotta" />
            Sobre nosotros
          </p>
          <h2 id="titulo-nosotros" className="font-serif text-3xl md:text-4xl">
            SweetVG, hecho con amor
          </h2>
          <p className="text-lg text-ink-soft">Pastelería artesanal de Vanesa Gamón · Eldorado, Misiones</p>
          <div className="flex flex-col gap-4 leading-relaxed">
            <p>
              Todo empezó en la cocina de casa, con una receta heredada y más ganas que certezas. Vanesa horneaba para su
              familia los domingos, y un día una torta de cumpleaños pasó de mano en mano entre los vecinos: desde
              entonces, todos querían la próxima.
            </p>
            <p>
              Hoy SweetVG sigue siendo una pastelería chica, hecha a mano, donde cada pedido lo prepara Vanesa con
              ingredientes elegidos uno por uno. Desde nuestra vidriera hasta una torta personalizada o una mesa dulce,
              cada preparación es una manera de acompañar tus momentos especiales.
            </p>
          </div>
          <p className="font-manuscrita text-4xl text-rosado-fuerte md:text-5xl">Porque cada ocasión merece algo delicioso.</p>
        </div>

        <div className="revelar relative aspect-[4/5] overflow-hidden rounded-3xl shadow-md md:aspect-[3/4]">
          <Image
            src="/pasteleros.jpg"
            alt="Dos pasteleros con delantales a rayas, abrazando panes recién horneados"
            fill
            unoptimized
            sizes="(min-width: 768px) 40vw, 100vw"
            className="object-cover object-[50%_30%]"
          />
        </div>
      </div>
    </section>
  );
}
