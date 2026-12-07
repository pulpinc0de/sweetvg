import type { ReactNode } from "react";

/** El título de una sección: una frase chica en terracota arriba y el título abajo. */
export function EncabezadoDeSeccion({
  frase,
  titulo,
  nivel = 2,
  id,
  accion,
}: {
  frase: string;
  titulo: string;
  nivel?: 1 | 2;
  id?: string;
  accion?: ReactNode;
}) {
  const Titulo = nivel === 1 ? "h1" : "h2";
  return (
    <div className="revelar flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-[0.14em] text-terracotta-text uppercase">{frase}</p>
        <Titulo id={id} className="font-serif text-3xl md:text-4xl">
          {titulo}
        </Titulo>
      </div>
      {accion}
    </div>
  );
}
