type Tono = "ok" | "apagado" | "aviso" | "peligro";

const TONOS: Record<Tono, string> = {
  ok: "bg-ok-bg text-ok",
  apagado: "bg-line text-ink-soft",
  aviso: "bg-butter text-amber-text",
  peligro: "bg-error-bg text-error",
};

export function Insignia({ tono, children }: { tono: Tono; children: string }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONOS[tono]}`}
    >
      {children}
    </span>
  );
}
