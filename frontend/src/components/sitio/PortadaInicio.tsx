import { ArrowRight, Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/primitivos/button";
import { cn } from "@/lib/utils";

/**
 * Lo primero que se ve: la foto de la portada ocupa casi toda la pantalla, con un degradé
 * beige a la izquierda para que el texto se lea.
 */
export function PortadaInicio() {
  return (
    <section
      aria-labelledby="titulo-portada"
      className="relative isolate flex min-h-[34rem] items-center overflow-hidden bg-rosado-claro md:min-h-[calc(100svh-8rem)] lg:min-h-[calc(100svh-4.5rem)] lg:max-h-[52rem]"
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
        className="absolute inset-0 -z-10 bg-rosado-claro/80 md:bg-transparent md:bg-linear-to-r md:from-rosado-claro md:from-40% md:via-rosado-claro/80 md:via-55% md:to-transparent md:to-75% lg:from-25% lg:via-rosado-claro/70 lg:via-38% lg:to-58%"
      />

      <div className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="flex max-w-xl flex-col items-start gap-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-bosque uppercase">
            <Heart aria-hidden="true" className="size-4 text-terracotta" />
            SweetVG · Eldorado, Misiones
          </p>
          <h1 id="titulo-portada" className="font-serif text-5xl leading-[1.1] md:text-6xl">
            Pasteles deliciosos para <span className="text-terracotta">cada ocasión</span>
          </h1>
          <p className="max-w-sm text-lg text-ink">Hecho a mano con amor, usando los mejores ingredientes.</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/vidriera"
              className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-12 gap-2 px-6 py-2 hover:bg-terracotta-dark")}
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
