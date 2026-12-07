import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/primitivos/button";
import { cn } from "@/lib/utils";

/** La última franja de la portada: invita a conocer las tortas personalizadas. */
export function InvitacionFinal() {
  return (
    <section aria-labelledby="titulo-invitacion" className="bg-secondary py-14">
      <div className="revelar mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4">
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold tracking-[0.14em] text-terracotta-text uppercase">Tu momento especial</p>
          <h2 id="titulo-invitacion" className="font-serif text-3xl md:text-4xl">
            La torta que imaginás, hecha para vos.
          </h2>
          <p className="max-w-xl text-ink-soft">
            Cumpleaños, encuentros y grandes festejos. Contanos qué soñás para tu próxima celebración.
          </p>
        </div>
        <Link
          href="/tortas"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "h-auto min-h-12 gap-2 bg-card px-6 py-2 hover:bg-card/70",
          )}
        >
          Descubrir tortas
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  );
}
