"use client";

import Image from "next/image";
import { useState } from "react";
import { AgregarAlCarrito } from "@/components/carrito/AgregarAlCarrito";
import { Card } from "@/components/primitivos/card";
import { Insignia } from "@/components/ui/Insignia";
import { formatearPrecio } from "@/lib/formatos";
import { cn } from "@/lib/utils";
import type { ProductoCatalogo } from "@/types/catalogo";

const IMAGEN_POR_DEFECTO = "/catalogo/sin-imagen.svg";

/**
 * Un producto del catálogo: foto 4:3, categoría, nombre y descripción, las presentaciones para
 * elegir (unidad / docena, unidad / pack, porción / entera…) con su precio, y el botón para
 * agregarlo al carrito.
 */
export function TarjetaProducto({
  producto,
  puedeComprar = false,
  horizontal = false,
}: {
  producto: ProductoCatalogo;
  /** Solo un cliente con sesión ve el botón de agregar al carrito. */
  puedeComprar?: boolean;
  /** Foto a la izquierda y datos a la derecha: una card más ancha y menos alta (por ejemplo, "Tus favoritos"). */
  horizontal?: boolean;
}) {
  const imagen = producto.imagenes[0] ?? IMAGEN_POR_DEFECTO;
  const [elegida, setElegida] = useState(0);
  const presentacion = producto.presentaciones[elegida] ?? producto.presentaciones[0];

  return (
    <article className="h-full">
      <Card
        className={cn(
          "h-full gap-0 overflow-hidden py-0 transition-shadow duration-300 hover:shadow-lg",
          horizontal && "flex-row",
        )}
      >
        <div className={cn("relative bg-secondary", horizontal ? "w-2/5 shrink-0" : "aspect-[4/3]")}>
          <Image
            src={imagen}
            alt={`Imagen ilustrativa: ${producto.nombre}`}
            fill
            sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 100vw"
            className={`object-cover ${producto.disponible === false ? "opacity-60 grayscale" : ""}`}
            // Se muestra tal cual: las fotos del catálogo de ejemplo ya vienen preparadas y las que
            // carga el Administrador son direcciones firmadas del almacenamiento externo.
            unoptimized
          />
          {producto.disponible === false && (
            <span className="absolute top-3 left-3">
              <Insignia tono="apagado">Sin stock</Insignia>
            </span>
          )}
        </div>

        <div className={cn("flex flex-1 flex-col p-4", horizontal ? "gap-2" : "gap-3")}>
          <div className="flex flex-col gap-1">
            {producto.categoria && (
              <p className="text-xs font-semibold tracking-wide text-terracotta-text">{producto.categoria}</p>
            )}
            <h3 className="font-serif text-xl">{producto.nombre}</h3>
            {producto.descripcion && (
              <p className={cn("text-sm text-ink-soft", horizontal && "line-clamp-2")}>{producto.descripcion}</p>
            )}
          </div>

          {presentacion && (
            <div className={cn("mt-auto flex flex-col", horizontal ? "gap-2" : "gap-3")}>
              <div
                role="radiogroup"
                aria-label={`Presentación de ${producto.nombre}`}
                className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg border border-border bg-card p-0.5"
              >
                {producto.presentaciones.map((opcion, indice) => (
                  <button
                    key={opcion.id}
                    type="button"
                    role="radio"
                    aria-checked={indice === elegida}
                    onClick={() => setElegida(indice)}
                    className={cn(
                      "min-h-7 rounded-md px-5 text-[0.8rem] font-medium transition-colors",
                      indice === elegida
                        ? "bg-rosado-claro text-terracotta-text"
                        : "text-ink hover:bg-secondary",
                      opcion.disponible === false && "line-through decoration-1",
                    )}
                  >
                    {opcion.nombre}
                  </button>
                ))}
              </div>

              <div className={cn("flex items-end justify-between gap-3 border-t border-border", horizontal ? "pt-2" : "pt-3")}>
                {/* Sin sesión el servidor no informa el precio. */}
                {presentacion.precio !== null && (
                  <div className="flex flex-col">
                    <span className="text-xl font-bold">{formatearPrecio(presentacion.precio)}</span>
                    <span className="text-sm text-ink-soft">por {presentacion.nombre.toLowerCase()}</span>
                  </div>
                )}
                {presentacion.disponible === false && <Insignia tono="apagado">Sin stock</Insignia>}
              </div>

              {puedeComprar && (
                <AgregarAlCarrito
                  key={presentacion.id}
                  modalidadId={presentacion.id}
                  etiqueta={`${producto.nombre}, ${presentacion.nombre}`}
                  disponible={presentacion.disponible === true}
                />
              )}
            </div>
          )}
        </div>
      </Card>
    </article>
  );
}
