import type { ReactNode } from "react";
import { AvisoNoLaborable } from "@/components/tienda/AvisoNoLaborable";
import { EncabezadoTienda } from "@/components/tienda/EncabezadoTienda";
import { PieTienda } from "@/components/tienda/PieTienda";
import { cn } from "@/lib/utils";

/**
 * Marco de las pantallas de la tienda: encabezado, aviso de días no laborables, contenido y pie.
 * Las pantallas de la portada manejan su propio ancho (`contenedor = false`); las demás se
 * centran en una columna.
 */
export function MarcoTienda({ children, contenedor = true }: { children: ReactNode; contenedor?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <EncabezadoTienda />
      <AvisoNoLaborable />
      <main className={cn("w-full flex-1", contenedor && "mx-auto max-w-6xl px-4 py-10")}>{children}</main>
      <PieTienda />
    </div>
  );
}
