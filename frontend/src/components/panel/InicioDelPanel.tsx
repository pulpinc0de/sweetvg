"use client";

import { AvisoDeStockBajo } from "@/components/insumos/AvisoDeStockBajo";
import { ResumenDelInicio } from "@/components/panel/ResumenDelInicio";
import { AvisoDeCancelaciones } from "@/components/pedidos/AvisoDeCancelaciones";
import { AvisoDeInsumos } from "@/components/pedidos/AvisoDeInsumos";
import { useSesion } from "@/hooks/useSesion";

/**
 * El inicio del panel, igual para el Empleado y el Administrador: los números de pedidos,
 * producción y lotes, y debajo los avisos que piden atención (solo aparecen cuando hay algo).
 * Las demás secciones están en el menú.
 */
export function InicioDelPanel() {
  const { data: perfil } = useSesion();
  if (!perfil) return null;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Hola, {perfil.nombre}</h1>
        <p className="text-ink-soft">Bienvenida/o al panel interno de SweetVG.</p>
      </header>

      <ResumenDelInicio />

      <div className="grid gap-4 sm:grid-cols-2">
        <AvisoDeCancelaciones />
        <AvisoDeInsumos />
        <AvisoDeStockBajo />
      </div>
    </section>
  );
}
