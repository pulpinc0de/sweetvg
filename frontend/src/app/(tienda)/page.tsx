import Image from "next/image";
import Link from "next/link";
import { CatalogoTienda } from "@/components/catalogo/CatalogoTienda";
import { buttonVariants } from "@/components/primitivos/button";
import { cn } from "@/lib/utils";
import { PedidosPersonalizados } from "@/components/tienda/PedidosPersonalizados";

export default function InicioDeLaTienda() {
  return (
    <div className="flex flex-col gap-12">
      {/* Portada beige a todo el ancho, aunque la tienda centre el resto del contenido. */}
      <section className="-mt-10 grid items-center gap-8 bg-beige py-12 shadow-[0_0_0_100vmax_var(--color-beige)] [clip-path:inset(0_-100vmax)] md:grid-cols-2">
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-serif text-4xl leading-tight md:text-5xl">Pastelería artesanal</h1>
          <p className="max-w-md text-lg text-ink-soft">
            Tortas, porciones, cajas dulces y mesas dulces hechas a mano en Eldorado, Misiones.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/pedir-torta"
              className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-11 px-5 py-2 hover:bg-terracotta-dark")}
            >
              Comprar torta personalizada
            </Link>
            <Link
              href="#titulo-catalogo"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-auto min-h-11 bg-card px-5 py-2 hover:bg-card/70")}
            >
              Ver nuestros productos
            </Link>
          </div>
        </div>
        <div className="relative aspect-4/5 w-full max-w-sm justify-self-center overflow-hidden rounded-3xl border border-border shadow-sm md:justify-self-end">
          <Image
            src="/hero.jpg"
            alt=""
            fill
            priority
            unoptimized
            sizes="(min-width: 768px) 384px, 100vw"
            className="object-cover"
          />
        </div>
      </section>
      <PedidosPersonalizados />
      <CatalogoTienda />
    </div>
  );
}
