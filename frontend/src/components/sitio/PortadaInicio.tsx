import { ArrowRight, Heart } from "lucide-react";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/primitivos/button";
import { AuroraTexto } from "@/components/ui/AuroraTexto";
import { cn } from "@/lib/utils";

/** Cada palabra entra un poquito después que la anterior. */
const RETRASO_ENTRE_PALABRAS_S = 0.12;

function Palabras({ texto, desde, className }: { texto: string; desde: number; className?: string }) {
  return texto.split(" ").map((palabra, indice) => (
    <span key={palabra}>
      <span
        className={cn("aparece inline-block", className)}
        style={{ "--retraso": `${desde + indice * RETRASO_ENTRE_PALABRAS_S}s` } as CSSProperties}
      >
        {palabra}
      </span>{" "}
    </span>
  ));
}

/** Entra con un retraso fijo, después de que terminó de escribirse el título. */
const conRetraso = (segundos: number) => ({ "--retraso": `${segundos}s` }) as CSSProperties;

/**
 * Lo primero que se ve: la foto de la portada ocupa casi toda la pantalla, con un degradé
 * rosado a la izquierda para que el texto se lea. Al cargar, el degradé cubre la foto y se va
 * retirando hasta su lugar, y el título, el texto y los botones entran de a uno.
 */
export function PortadaInicio() {
  return (
    <section
      aria-labelledby="titulo-portada"
      className="relative isolate flex min-h-[34rem] items-center overflow-hidden bg-rosado-palido md:min-h-[calc(100svh-8rem)] lg:min-h-[calc(100svh-4.5rem)] lg:max-h-[52rem]"
    >
      {/* La foto arranca un poco a la derecha: el pastel queda más al costado y el degradé lo tapa menos. */}
      <div className="absolute inset-y-0 right-0 -z-20 w-full md:left-[36%] lg:left-[20%] md:w-auto">
        <Image
          src="/hero.jpg"
          alt="Torta artesanal de dulce de leche y frutos rojos, con tarta de limón y galletitas"
          fill
          priority
          unoptimized
          sizes="100vw"
          className="object-cover object-[75%_25%]"
        />
      </div>
      <div
        aria-hidden="true"
        className="portada-degrade absolute inset-0 -z-10 bg-rosado-palido/80 md:bg-transparent md:bg-linear-to-r md:from-rosado-palido md:from-40% md:via-rosado-palido/80 md:via-55% md:to-transparent md:to-75% lg:from-25% lg:via-rosado-palido/70 lg:via-38% lg:to-58%"
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex max-w-xl flex-col items-start gap-5">
          <p
            className="aparece font-destacada flex items-center gap-2 text-sm font-semibold tracking-[0.14em] text-bosque uppercase"
            style={conRetraso(0.1)}
          >
            <Heart aria-hidden="true" className="size-4 text-terracotta" />
            SweetVG · Eldorado, Misiones
          </p>
          <h1 id="titulo-portada" className="font-serif text-5xl leading-[1.1] [font-size-adjust:none] md:text-7xl">
            <Palabras texto="Pasteles deliciosos para" desde={0.25} />
            <span
              className="aparece inline-block"
              style={{ "--retraso": `${0.25 + 3 * RETRASO_ENTRE_PALABRAS_S}s` } as CSSProperties}
            >
              <AuroraTexto>cada ocasión</AuroraTexto>
            </span>
          </h1>
          <p className="aparece max-w-sm text-lg text-ink" style={conRetraso(0.95)}>
            Hecho a mano con amor, usando los mejores ingredientes.
          </p>
          <div className="aparece flex flex-wrap gap-3 pt-2" style={conRetraso(1.15)}>
            <Link
              href="/vidriera"
              className={cn(
                buttonVariants({ size: "lg" }),
                "brillo h-auto min-h-12 gap-2 bg-ink px-6 py-2 text-beige hover:bg-ink-soft",
              )}
            >
              Ver vidriera
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link
              href="/pedir-torta"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-auto min-h-12 bg-card/90 px-6 py-2 hover:bg-card",
              )}
            >
              Torta personalizada
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
