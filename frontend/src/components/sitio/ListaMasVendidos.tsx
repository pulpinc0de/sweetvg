"use client";

import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { AvisoVisitante } from "@/components/sitio/AvisoVisitante";
import { Cargando, EstadoError, EstadoVacio } from "@/components/ui/Estados";
import { useMasVendidos } from "@/hooks/useMasVendidos";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";

/** Las tortas que más compra la gente. El orden y la lista los decide el servidor. */
export function ListaMasVendidos() {
  const sesion = useSesion();
  const consulta = useMasVendidos(sesion.data?.id ?? null, !sesion.isPending);
  const puedeComprar = sesion.data?.rol === "Cliente";
  const esVisitante = !sesion.isPending && sesion.data === null;

  if (sesion.isPending || consulta.isPending) return <Cargando texto="Cargando las tortas más vendidas…" />;
  if (consulta.isError) {
    return (
      <EstadoError mensajes={comoErrorDeApi(consulta.error).mensajes} alReintentar={() => void consulta.refetch()} />
    );
  }

  const { productos } = consulta.data;
  if (productos.length === 0) {
    return (
      <EstadoVacio
        titulo="Todavía no hay tortas para mostrar."
        texto="Apenas tengamos tortas en la vidriera, acá vas a ver las que más eligen nuestros clientes."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {esVisitante && <AvisoVisitante />}
      <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {productos.map((producto, indice) => (
          <li key={producto.id} className="relative">
            <span className="absolute top-3 right-3 z-10 flex size-9 items-center justify-center rounded-full bg-rosado font-serif text-lg text-white shadow">
              <span className="sr-only">Puesto </span>
              {indice + 1}
            </span>
            <TarjetaProducto producto={producto} puedeComprar={puedeComprar} />
          </li>
        ))}
      </ol>
    </div>
  );
}
