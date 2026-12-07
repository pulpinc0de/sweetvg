import type { ReactNode } from "react";

/** El título de una sección: una frase chica en terracota arriba y el título abajo. */
export function EncabezadoDeSeccion({
  frase,
  titulo,
  nivel = 2,
  id,
  accion,
  sobreFondoOscuro = false,
  sobreOliva = false,
  destacado = false,
}: {
  frase: string;
  titulo: string;
  nivel?: 1 | 2;
  id?: string;
  accion?: ReactNode;
  sobreFondoOscuro?: boolean;
  /** Sobre el fondo verde oliva de la vidriera: la frase va en verde oscuro para que se lea. */
  sobreOliva?: boolean;
  /** El título va con la fuente destacada (los de la vidriera). */
  destacado?: boolean;
}) {
  const Titulo = nivel === 1 ? "h1" : "h2";
  return (
    <div className="revelar flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <p
          className={`text-xs font-semibold tracking-[0.14em] uppercase ${sobreFondoOscuro ? "text-rosado" : sobreOliva ? "text-bosque" : "text-terracotta-text"}`}
        >
          {frase}
        </p>
        <Titulo id={id} className={`${destacado ? "font-destacada" : "font-serif"} text-3xl md:text-4xl ${sobreFondoOscuro ? "text-beige" : ""}`}>
          {titulo}
        </Titulo>
      </div>
      {accion}
    </div>
  );
}
