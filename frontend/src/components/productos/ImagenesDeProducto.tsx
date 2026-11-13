"use client";

import { useRef, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { useAgregarImagen, useQuitarImagen } from "@/hooks/useProductos";
import { comoErrorDeApi } from "@/lib/errores";
import type { ProductoFicha } from "@/types/productos";

const TIPOS_ACEPTADOS = "image/jpeg,image/png,image/webp";
const TAMANO_MAXIMO_BYTES = 5 * 1024 * 1024;

/** Las imágenes del producto (hasta 5): se suben de a una y se pueden quitar. */
export function ImagenesDeProducto({ ficha }: { ficha: ProductoFicha }) {
  const entrada = useRef<HTMLInputElement>(null);
  const agregar = useAgregarImagen(ficha.id);
  const quitar = useQuitarImagen(ficha.id);
  const [errores, setErrores] = useState<string[]>([]);
  const noSeAgrega = ficha.restricciones.agregarImagen;

  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-imagenes">
      <h2 id="titulo-imagenes" className="font-serif text-2xl">
        Imágenes
      </h2>
      <Alerta tono="error" mensajes={errores} />
      {ficha.imagenes.length === 0 ? (
        <p className="text-ink-soft">Todavía no tiene imágenes.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ficha.imagenes.map((imagen, i) => (
            <li key={imagen.ruta} className="flex flex-col gap-2 rounded-xl border border-line p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- direcciones firmadas que vencen */}
              <img
                src={imagen.url}
                alt={`Imagen ${i + 1} de ${ficha.nombre}`}
                className="aspect-square w-full rounded-lg object-cover"
              />
              <Boton
                variante="secundario"
                cargando={quitar.isPending && quitar.variables === imagen.ruta}
                onClick={() =>
                  quitar.mutate(imagen.ruta, {
                    onSuccess: () => setErrores([]),
                    onError: (error) => setErrores(comoErrorDeApi(error).mensajes),
                  })
                }
              >
                Quitar
              </Boton>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={entrada}
        type="file"
        accept={TIPOS_ACEPTADOS}
        className="sr-only"
        aria-label="Elegir una imagen"
        onChange={(evento) => {
          const archivo = evento.target.files?.[0];
          evento.target.value = "";
          if (!archivo) return;
          // Validación de comodidad: el servidor revisa el formato real y el tamaño.
          if (archivo.size > TAMANO_MAXIMO_BYTES) {
            setErrores(["La imagen supera los 5 MB. Elegí una más liviana."]);
            return;
          }
          setErrores([]);
          agregar.mutate(archivo, { onError: (error) => setErrores(comoErrorDeApi(error).mensajes) });
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Boton
          variante="secundario"
          disabled={Boolean(noSeAgrega)}
          cargando={agregar.isPending}
          onClick={() => entrada.current?.click()}
        >
          Agregar imagen
        </Boton>
        <span className="text-sm text-ink-soft">{noSeAgrega ?? "JPG, PNG o WebP, de hasta 5 MB."}</span>
      </div>
    </section>
  );
}
