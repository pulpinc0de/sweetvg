"use client";

import { useId, useRef, useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { useSubirImagen } from "@/hooks/useSolicitudes";
import { comoErrorDeApi } from "@/lib/errores";
import type { ImagenSubida } from "@/types/solicitudes";

interface Props {
  imagenes: ImagenSubida[];
  maximo: number;
  deshabilitado: boolean;
  error?: string;
  alCambiar: (imagenes: ImagenSubida[]) => void;
}

interface Rechazo {
  nombre: string;
  mensaje: string;
}

/**
 * Adjuntar imágenes de referencia, una por una. El servidor revisa el formato y el tamaño de
 * cada una: si alguna no sirve se avisa por separado y las demás siguen adelante.
 */
export function ImagenesDeReferencia({ imagenes, maximo, deshabilitado, error, alCambiar }: Props) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const subir = useSubirImagen();
  const [rechazos, setRechazos] = useState<Rechazo[]>([]);
  const [subiendo, setSubiendo] = useState(false);

  async function alElegir(archivos: FileList | null) {
    if (!archivos || archivos.length === 0) return;
    setSubiendo(true);
    const nuevos: Rechazo[] = [];
    let actuales = imagenes;
    for (const archivo of Array.from(archivos)) {
      if (actuales.length >= maximo) {
        nuevos.push({
          nombre: archivo.name,
          mensaje: `Podés adjuntar hasta ${maximo} imágenes.`,
        });
        continue;
      }
      try {
        const subida = await subir.mutateAsync(archivo);
        actuales = [...actuales, subida];
        alCambiar(actuales);
      } catch (falla) {
        const { errores, mensajes } = comoErrorDeApi(falla);
        nuevos.push({
          nombre: archivo.name,
          mensaje: errores.imagen?.[0] ?? mensajes[0],
        });
      }
    }
    setRechazos(nuevos);
    setSubiendo(false);
    if (entrada.current) entrada.current.value = "";
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={entrada}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          disabled={deshabilitado || subiendo || imagenes.length >= maximo}
          onChange={(e) => void alElegir(e.target.files)}
        />
        <Boton
          variante="secundario"
          cargando={subiendo}
          disabled={deshabilitado || imagenes.length >= maximo}
          onClick={() => entrada.current?.click()}
        >
          {subiendo ? "Subiendo…" : "Agregar imágenes"}
        </Boton>
        <span className="text-sm text-ink-soft">
          {imagenes.length} de {maximo} · JPG, PNG o WebP
        </span>
      </div>

      {rechazos.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-sm font-medium text-error">
          {rechazos.map((rechazo) => (
            <li key={`${rechazo.nombre}-${rechazo.mensaje}`}>
              {rechazo.nombre}: {rechazo.mensaje}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}

      {imagenes.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {imagenes.map((imagen, indice) => (
            <li key={imagen.ruta} className="flex flex-col gap-1">
              {/* La dirección es temporal y firmada: no pasa por el optimizador de imágenes. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagen.url}
                alt={`Imagen de referencia ${indice + 1}`}
                className="aspect-square w-full rounded-xl border border-border object-cover"
              />
              <Boton
                variante="texto"
                disabled={deshabilitado}
                onClick={() => alCambiar(imagenes.filter((otra) => otra.ruta !== imagen.ruta))}
              >
                Quitar
              </Boton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
