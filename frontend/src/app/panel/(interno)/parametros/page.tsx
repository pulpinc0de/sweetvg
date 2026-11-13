import type { Metadata } from "next";
import { CotizacionAutomatica } from "@/components/parametros/CotizacionAutomatica";
import { ParametrosDelSistema } from "@/components/parametros/ParametrosDelSistema";
import { PreciosDeCubiertas } from "@/components/parametros/PreciosDeCubiertas";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Parámetros · Panel SweetVG" };

export default function Parametros() {
  return (
    <div className="flex flex-col gap-10">
      <ParametrosDelSistema />
      <PreciosDeCubiertas />
      <CotizacionAutomatica />
    </div>
  );
}
