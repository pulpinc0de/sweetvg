"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/primitivos/button";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { AvisoVisitante } from "@/components/sitio/AvisoVisitante";
import { EncabezadoDeSeccion } from "@/components/sitio/EncabezadoDeSeccion";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useCatalogo } from "@/hooks/useCatalogo";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { cn } from "@/lib/utils";

const SIN_FILTROS = { busqueda: "", categoriaId: "" };
const MAXIMO_DE_PRODUCTOS = 4;

/** Una muestra de la vidriera en la portada: un producto de cada categoría (tartas, medialunas, tortas…). */
export function MuestraDeVidriera() {
  const sesion = useSesion();
  const consulta = useCatalogo(SIN_FILTROS, sesion.data?.id ?? null, !sesion.isPending);
  const puedeComprar = sesion.data?.rol === "Cliente";
  const esVisitante = !sesion.isPending && sesion.data === null;

  const muestra = (consulta.data?.categorias ?? [])
    .flatMap((categoria) => categoria.productos.slice(0, 1))
    .slice(0, MAXIMO_DE_PRODUCTOS);

  return (
    <section aria-labelledby="titulo-muestra" className="bg-cafe-noir">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-14 lg:px-6">
        <EncabezadoDeSeccion
          sobreFondoOscuro
          destacado
          frase="Un antojo irresistible"
          titulo="En nuestra vidriera"
          id="titulo-muestra"
          accion={
            <Link
              href="/vidriera"
              className={cn(buttonVariants({ size: "lg" }), "brillo h-auto min-h-12 gap-2 px-6 py-2 hover:bg-terracotta-dark")}
            >
              Ver vidriera
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          }
        />
        {esVisitante && <AvisoVisitante sobreFondoOscuro />}

        {sesion.isPending || consulta.isPending ? (
          <Cargando texto="Cargando la vidriera…" sobreFondoOscuro />
        ) : consulta.isError ? (
          <EstadoError mensajes={comoErrorDeApi(consulta.error).mensajes} alReintentar={() => void consulta.refetch()} />
        ) : muestra.length === 0 ? (
          <EstadoVacio titulo="Todavía no hay productos en la vidriera." texto="Volvé en un rato: estamos horneando." />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {muestra.map((producto) => (
              <li key={producto.id} className="revelar">
                {/* El zoom va en un envoltorio: la animación de aparición de la <li> dejaría fija su transformación. */}
                <div className="relative h-full transition-transform duration-300 ease-out hover:z-10 motion-safe:hover:scale-[1.06]">
                  <TarjetaProducto producto={producto} puedeComprar={puedeComprar} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
