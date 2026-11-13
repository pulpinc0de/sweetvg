import { Insignia } from "@/components/ui/Insignia";
import type { SituacionLote } from "@/types/inventario";

/** Rojo si venció, amarillo si vence dentro de los días de alerta, verde si no. */
export function SituacionDeLote({
  situacion,
  diasParaVencer,
}: {
  situacion: SituacionLote;
  diasParaVencer: number | null;
}) {
  if (situacion === "Vencido") return <Insignia tono="peligro">Vencido</Insignia>;
  if (situacion === "PorVencer") {
    const texto =
      diasParaVencer === 0
        ? "Vence hoy"
        : diasParaVencer === 1
          ? "Vence mañana"
          : `Vence en ${diasParaVencer} días`;
    return <Insignia tono="aviso">{texto}</Insignia>;
  }
  return <Insignia tono="ok">{diasParaVencer === null ? "No vence" : "Vigente"}</Insignia>;
}
