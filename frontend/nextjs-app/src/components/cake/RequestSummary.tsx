import { responseDays } from "@/data/cake";
import { formatPrice } from "@/lib/catalog";
import { formatLongDate } from "@/lib/schedule";
import type { Coating, PickupSelection, TierForm } from "@/types/cake";
import { primaryButtonClass } from "./FormControls";

interface RequestSummaryProps {
  coating: Coating;
  shape: string;
  shapeOther: string;
  tiers: TierForm[];
  totals: { weight: number; portions: number; basePrice: number; sweetTableSubtotal: number; total: number };
  hasSweetTable: boolean;
  pickup: PickupSelection | null;
  hasErrors: boolean;
}

const formatWeight = (kg: number): string => `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(kg)} kg`;

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{label}</dt>
      <dd className={`text-right tabular-nums ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}

export default function RequestSummary({
  coating,
  shape,
  shapeOther,
  tiers,
  totals,
  hasSweetTable,
  pickup,
  hasErrors,
}:RequestSummaryProps) {
  const shapeLabel = shapeOther.trim() ? `${shape}: ${shapeOther.trim()}` : shape;
  const pickupLabel = pickup?.date ? `${formatLongDate(pickup.date)}${pickup.time ? ` · ${pickup.time} h` : ""}` : "Sin elegir";

  return (
    <aside aria-label="Resumen de la solicitud" className="flex flex-col gap-4 rounded-[20px] border border-line bg-paper p-5 sm:p-7 lg:sticky lg:top-6">
      <h2 className="font-serif text-[26px] leading-[1.15]">Resumen de tu solicitud</h2>

      <dl className="flex flex-col gap-2 text-[15px]">
        <Row label="Cubierta" value={coating.label} />
        <Row label="Forma" value={shapeLabel || "Sin elegir"} />
        <Row label="Pisos" value={String(tiers.length)} />
        <Row label="Peso total" value={formatWeight(totals.weight)} />
        <Row label="Porciones estimadas" value={totals.portions > 0 ? `≈ ${totals.portions}` : "—"} />
        <Row label="Retiro" value={pickupLabel} />
      </dl>

      <dl className="flex flex-col gap-2 border-t border-line pt-4 text-[15px]" aria-live="polite">
        <Row label={`Torta (${formatPrice(coating.pricePerKg)} por kg)`} value={formatPrice(totals.basePrice)} />
        {hasSweetTable && <Row label="Mesa dulce" value={formatPrice(totals.sweetTableSubtotal)} />}
        <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-dashed border-[#dcc6af] pt-3">
          <dt className="font-semibold">Total estimado</dt>
          <dd className="font-serif text-[30px] leading-none">{formatPrice(totals.total)}</dd>
        </div>
      </dl>

      <p className="rounded-[10px] bg-[#fbeacb] px-3.5 py-3 text-[13.5px] leading-[1.5] text-amber-text">
        Este es un precio estimado. El negocio revisará tu solicitud, calculará el monto final (diseño, insumos especiales y mano de
        obra) y te responderá en aproximadamente {responseDays} días. Si no recibís respuesta en ese tiempo, podrás reenviarla desde Mis
        Pedidos. Recién entonces podrás abonar la seña del 50% para confirmar tu pedido. La seña no se reintegra en caso de
        cancelación.
      </p>

      {hasErrors && (
        <p role="alert" className="text-sm font-medium text-[#9a2f12]">
          Revisá los campos marcados antes de enviar la solicitud.
        </p>
      )}
      <button type="submit" className={`${primaryButtonClass} w-full`}>
        Enviar Solicitud
      </button>
    </aside>
  );
}
