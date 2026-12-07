"use client";

import { Heart } from "lucide-react";
import { TarjetaProducto } from "@/components/catalogo/TarjetaProducto";
import { useFavoritos } from "@/hooks/useFavoritos";
import { useSesion } from "@/hooks/useSesion";

/**
 * "Tus favoritos": lo que más compró el cliente y productos de lo que le gusta, para avisarle que
 * hay de lo suyo. La lista la arma el servidor. Es un extra: sin sesión de cliente, sin compras
 * previas o si no se pudo traer, no se muestra nada y el resto de la vidriera sigue igual.
 */
export function TusFavoritos() {
  const sesion = useSesion();
  const esCliente = sesion.data?.rol === "Cliente";
  const consulta = useFavoritos(sesion.data?.id ?? null, esCliente);

  const productos = consulta.data?.productos ?? [];
  if (!esCliente || productos.length === 0) return null;

  return (
    <section
      aria-labelledby="titulo-favoritos"
      className="flex flex-col gap-4 rounded-3xl bg-rosado-claro/60 p-5 md:p-6"
    >
      <header className="flex flex-col gap-1">
        <h3 id="titulo-favoritos" className="flex items-center gap-3 font-serif text-2xl">
          <Heart aria-hidden="true" className="size-6 text-terracotta-text" />
          Tus favoritos
        </h3>
        <p className="text-ink-soft">Hay de lo que más te gusta. ¡Mirá lo que tenemos hoy!</p>
      </header>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {productos.map((producto) => (
          <li key={producto.id}>
            <TarjetaProducto producto={producto} puedeComprar />
          </li>
        ))}
      </ul>
    </section>
  );
}
