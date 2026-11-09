import Image from "next/image";
import { Insignia } from "@/components/ui/Insignia";
import { formatearPrecio } from "@/lib/formatos";
import type { ProductoCatalogo } from "@/types/catalogo";

const IMAGEN_POR_DEFECTO = "/catalogo/sin-imagen.svg";

/** Un producto del catálogo: imagen, descripción y cada presentación con su precio y disponibilidad. */
export function TarjetaProducto({ producto }: { producto: ProductoCatalogo }) {
  const imagen = producto.imagenes[0] ?? IMAGEN_POR_DEFECTO;

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
      <div className="relative aspect-[4/3] bg-paper">
        <Image
          src={imagen}
          alt={`Imagen ilustrativa: ${producto.nombre}`}
          fill
          sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 100vw"
          className={`object-cover ${producto.disponible ? "" : "opacity-60 grayscale"}`}
          // Son ilustraciones vectoriales: no hay nada que optimizar.
          unoptimized
        />
        {!producto.disponible && (
          <span className="absolute top-3 left-3">
            <Insignia tono="apagado">Sin stock</Insignia>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h3 className="font-serif text-xl">{producto.nombre}</h3>
          {producto.descripcion && <p className="text-sm text-ink-soft">{producto.descripcion}</p>}
        </div>

        <ul className="mt-auto flex flex-col divide-y divide-line border-t border-line">
          {producto.presentaciones.map((presentacion) => (
            <li
              key={presentacion.id}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span className="font-medium">{presentacion.nombre}</span>
              <span className="flex items-center gap-2">
                {!presentacion.disponible && <Insignia tono="apagado">Sin stock</Insignia>}
                <span className="font-semibold">{formatearPrecio(presentacion.precio)}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
