"use client";

import { useRef, useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { ConfirmarAccion } from "@/components/ui/ConfirmarAccion";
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
  /** La imagen que se va a quitar, esperando la confirmación. */
  const [porQuitar, setPorQuitar] = useState<{ ruta: string; url: string; numero: number } | null>(null);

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
            <li key={imagen.ruta} className="flex flex-col gap-2 rounded-2xl border border-border p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- direcciones firmadas que vencen */}
              <img
                src={imagen.url}
                alt={`Imagen ${i + 1} de ${ficha.nombre}`}
                className="aspect-square w-full rounded-xl object-cover"
              />
              <Boton
                variante="secundario"
                cargando={quitar.isPending && quitar.variables === imagen.ruta}
                onClick={() => setPorQuitar({ ruta: imagen.ruta, url: imagen.url, numero: i + 1 })}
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
      <ConfirmarAccion
        abierto={porQuitar !== null}
        titulo={`¿Quitar la imagen ${porQuitar?.numero ?? ""} de ${ficha.nombre}?`}
        textoConfirmar="Sí, quitar imagen"
        peligro
        cargando={quitar.isPending}
        alConfirmar={() =>
          porQuitar &&
          quitar.mutate(porQuitar.ruta, {
            onSuccess: () => {
              setPorQuitar(null);
              setErrores([]);
            },
            onError: (error) => {
              setPorQuitar(null);
              setErrores(comoErrorDeApi(error).mensajes);
            },
          })
        }
        alCancelar={() => setPorQuitar(null)}
      >
        {porQuitar && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- direcciones firmadas que vencen */}
            <img src={porQuitar.url} alt="" className="mx-auto h-32 w-32 rounded-xl object-cover" />
            <p>Deja de mostrarse en el catálogo. Para volver a tenerla hay que subirla de nuevo.</p>
          </>
        )}
      </ConfirmarAccion>
    </section>
  );
}
