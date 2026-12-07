import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/primitivos/button";
import { EncabezadoDeSeccion } from "@/components/sitio/EncabezadoDeSeccion";
import { cn } from "@/lib/utils";

/** La pantalla de tortas: invita a pedir una torta personalizada (o una mesa dulce). */
export function InvitacionTortas() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10">
      <EncabezadoDeSeccion frase="Tu momento especial" titulo="Tortas y mesas dulces a tu medida" nivel={1} />

      <div className="relative aspect-[2/1] w-full overflow-hidden rounded-3xl border border-border shadow-sm">
        <Image
          src="/hero.jpg"
          alt="Torta artesanal de dulce de leche y frutos rojos"
          fill
          priority
          unoptimized
          sizes="(min-width: 1152px) 1120px, 100vw"
          className="object-cover object-[70%_center]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <p className="font-serif text-2xl md:text-3xl">Contanos la fecha y cómo imaginás tu torta.</p>
          <p className="text-ink-soft">
            Elegís los pisos, los sabores y los rellenos, y ves el precio al instante. Nosotros la preparamos a mano.
          </p>
        </div>
        <Link
          href="/pedir-torta"
          className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-12 gap-2 px-6 py-2 hover:bg-terracotta-dark")}
        >
          Torta personalizada
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>

      <p className="text-ink-soft">
        ¿Es para un evento grande?{" "}
        <Link href="/pedir-mesa-dulce" className="font-semibold text-terracotta-text underline">
          Armá tu mesa dulce
        </Link>
        .
      </p>
    </div>
  );
}
