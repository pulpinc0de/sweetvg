import { Badge } from "@/components/primitivos/badge";

type Tono = "ok" | "apagado" | "aviso" | "peligro";

const TONOS: Record<Tono, string> = {
  ok: "bg-oliva-claro text-bosque",
  apagado: "bg-secondary text-ink-soft",
  aviso: "bg-butter text-amber-text",
  peligro: "bg-error-bg text-error",
};

export function Insignia({ tono, children }: { tono: Tono; children: string }) {
  return (
    <Badge className={`h-auto px-2.5 py-0.5 font-semibold ${TONOS[tono]}`}>{children}</Badge>
  );
}
