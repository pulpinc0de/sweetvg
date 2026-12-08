"use client";

import { AvisoDeStockBajo } from "@/components/insumos/AvisoDeStockBajo";
import { CargaDeSemanas } from "@/components/panel/CargaDeSemanas";
import { ResumenDelInicio } from "@/components/panel/ResumenDelInicio";
import { SemanaDeRetiros } from "@/components/panel/SemanaDeRetiros";
import { VentasRecientes } from "@/components/panel/VentasRecientes";
import { AvisoDeCancelaciones } from "@/components/pedidos/AvisoDeCancelaciones";
import { AvisoDeInsumos } from "@/components/pedidos/AvisoDeInsumos";
import { useSesion } from "@/hooks/useSesion";

/**
 * El inicio del panel, en una grilla de piezas de distinto tamaño: los retiros de la semana, los
 * números de pedidos, producción y lotes, la carga que viene y, solo para el Administrador, las
 * ventas recientes. Debajo, los avisos que piden atención (solo aparecen cuando hay algo).
 */
export function InicioDelPanel() {
  const { data: perfil } = useSesion();
  if (!perfil) return null;
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = perfil.rol === "Administrador";

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Hola, {perfil.nombre}</h1>
        <p className="text-ink-soft">Bienvenida/o al panel interno de SweetVG.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <SemanaDeRetiros className="sm:col-span-2 xl:col-span-4 xl:row-span-2" />
        <ResumenDelInicio />
        {esAdministrador ? (
          <>
            <VentasRecientes className="sm:col-span-2 xl:col-span-4 xl:row-span-2" />
            <CargaDeSemanas className="sm:col-span-2 xl:col-span-2" />
          </>
        ) : (
          <CargaDeSemanas className="sm:col-span-2 xl:col-span-4" />
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AvisoDeCancelaciones />
        <AvisoDeInsumos />
        <AvisoDeStockBajo />
      </div>
    </section>
  );
}
