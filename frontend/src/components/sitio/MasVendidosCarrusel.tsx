"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { AvisoVisitante } from "@/components/sitio/AvisoVisitante";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useMasVendidos } from "@/hooks/useMasVendidos";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import type { ProductoCatalogo } from "@/types/catalogo";

const BOTON_FLECHA =
  "inline-flex size-10 items-center justify-center rounded-full border border-ink/40 bg-transparent text-ink transition-colors hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:pointer-events-none disabled:opacity-35";

/** Las tarjetas en fila, con flechas para correrlas. Cada tarjeta se detiene al inicio de la vista. */
function Pista({
  productos,
  puedeComprar,
  encabezado,
}: {
  productos: ProductoCatalogo[];
  puedeComprar: boolean;
  encabezado: ReactNode;
}) {
  const lista = useRef<HTMLUListElement>(null);
  const [limites, setLimites] = useState({ alInicio: true, alFinal: false });

  const medir = useCallback(() => {
    const el = lista.current;
    if (!el) return;
    setLimites({
      alInicio: el.scrollLeft <= 4,
      alFinal: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [medir, productos.length]);

  const mover = (sentido: 1 | -1) => {
    const el = lista.current;
    if (!el) return;
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: sentido * el.clientWidth * 0.85, behavior: sinMovimiento ? "auto" : "smooth" });
  };

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        {encabezado}
        <div className="flex shrink-0 gap-2">
        <button
          type="button"
          className={BOTON_FLECHA}
          aria-label="Ver los anteriores"
          disabled={limites.alInicio}
          onClick={() => mover(-1)}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          className={BOTON_FLECHA}
          aria-label="Ver los siguientes"
          disabled={limites.alFinal}
          onClick={() => mover(1)}
        >
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
        </div>
      </div>
      <ul
        ref={lista}
        onScroll={medir}
        aria-label="Los más vendidos"
        className="-mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {productos.map((producto) => (
          <li key={producto.id} className="w-64 shrink-0 snap-start sm:w-72">
            <TarjetaProducto producto={producto} puedeComprar={puedeComprar} />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Los más vendidos (tortas y tartas), debajo de la portada: una foto en arco a la izquierda y las
 * tarjetas en carrusel a la derecha. El orden y la lista los decide el servidor.
 */
export function MasVendidosCarrusel() {
  const sesion = useSesion();
  const consulta = useMasVendidos(sesion.data?.id ?? null, !sesion.isPending);
  const puedeComprar = sesion.data?.rol === "Cliente";
  const esVisitante = !sesion.isPending && sesion.data === null;
  const productos = consulta.data?.productos ?? [];
  const encabezado = (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold tracking-[0.14em] text-terracotta-text uppercase">Las preferidas de todos</p>
      <h2 id="titulo-mas-vendidos" className="font-serif text-3xl md:text-4xl">
        Los más vendidos
      </h2>
    </div>
  );

  return (
    <section
      id="mas-vendidos"
      aria-labelledby="titulo-mas-vendidos"
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 py-14"
    >
      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-center xl:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="revelar relative hidden aspect-[3/4] overflow-hidden rounded-t-full rounded-b-3xl bg-secondary lg:block">
          <Image
            src="/catalogo/pack-desayuno.jpg"
            alt=""
            fill
            unoptimized
            sizes="18rem"
            className="object-cover object-[60%_50%]"
          />
        </div>

        <div className="revelar flex min-w-0 flex-col gap-6">
          {productos.length === 0 && encabezado}
          {sesion.isPending || consulta.isPending ? (
            <Cargando texto="Cargando los más vendidos…" />
          ) : consulta.isError ? (
            <EstadoError
              mensajes={comoErrorDeApi(consulta.error).mensajes}
              alReintentar={() => void consulta.refetch()}
            />
          ) : productos.length === 0 ? (
            <EstadoVacio
              titulo="Todavía no hay tortas ni tartas para mostrar."
              texto="Apenas tengamos productos en la vidriera, acá vas a ver los que más eligen nuestros clientes."
            />
          ) : (
            <Pista productos={productos} puedeComprar={puedeComprar} encabezado={encabezado} />
          )}
          {esVisitante && <AvisoVisitante />}
        </div>
      </div>
    </section>
  );
}
