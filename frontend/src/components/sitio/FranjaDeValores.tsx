import { CakeSlice, Heart, Leaf } from "lucide-react";

const VALORES = [
  { icono: Heart, titulo: "Hecho con amor", texto: "Artesanal, de principio a fin" },
  { icono: Leaf, titulo: "Buenos ingredientes", texto: "El sabor está en los detalles" },
  { icono: CakeSlice, titulo: "Para tu ocasión", texto: "Cada celebración, su torta" },
] as const;

/** Tres frases cortas debajo de la portada. */
export function FranjaDeValores() {
  return (
    <section aria-label="Nuestra esencia" className="border-b border-border bg-secondary/60">
      <ul className="mx-auto grid max-w-6xl gap-5 px-4 py-7 sm:grid-cols-3">
        {VALORES.map(({ icono: Icono, titulo, texto }) => (
          <li key={titulo} className="revelar flex items-center gap-4 sm:justify-center">
            <Icono aria-hidden="true" className="size-8 shrink-0 text-terracotta" strokeWidth={1.4} />
            <div>
              <p className="font-semibold">{titulo}</p>
              <p className="text-sm text-ink-soft">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
