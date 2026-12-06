import Image from "next/image";
import { Card } from "@/components/primitivos/card";
import { AgregarAlCarrito } from "@/components/carrito/AgregarAlCarrito";
import { Insignia } from "@/components/ui/Insignia";
import { formatearPrecio } from "@/lib/formatos";
import type { ProductoCatalogo } from "@/types/catalogo";

const IMAGEN_POR_DEFECTO = "/catalogo/sin-imagen.svg";

/** Un producto del catálogo: imagen, descripción y cada presentación con su precio y disponibilidad. */
export function TarjetaProducto({
  producto,
  puedeComprar = false,
}: {
  producto: ProductoCatalogo;
  /** Solo un cliente con sesión ve el botón de agregar al carrito. */
  puedeComprar?: boolean;
}) {
  const imagen = producto.imagenes[0] ?? IMAGEN_POR_DEFECTO;

  return (
    <article className="h-full">
      <Card className="h-full gap-0 py-0">
        <div className="relative aspect-[4/3] bg-secondary">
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

        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="flex flex-col gap-1">
            <h3 className="font-serif text-xl">{producto.nombre}</h3>
            {producto.descripcion && <p className="text-sm text-ink-soft">{producto.descripcion}</p>}
          </div>

          <ul className="mt-auto flex flex-col divide-y divide-border border-t border-border">
            {producto.presentaciones.map((presentacion) => (
              <li key={presentacion.id} className="py-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{presentacion.nombre}</span>
                  <span className="flex items-center gap-2">
                    {presentacion.disponible === false && <Insignia tono="apagado">Sin stock</Insignia>}
                    {/* Sin sesión el servidor no informa el precio. */}
                    {presentacion.precio !== null && (
                      <span className="font-bold text-terracotta-text">{formatearPrecio(presentacion.precio)}</span>
                    )}
                  </span>
                </div>
                {puedeComprar && (
                  <div className="mt-2">
                    <AgregarAlCarrito
                      modalidadId={presentacion.id}
                      etiqueta={`${producto.nombre}, ${presentacion.nombre}`}
                      disponible={presentacion.disponible === true}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </article>
  );
}
