"use client";

import { useState } from "react";
import { minDaysWithSweetTable, minSweetTableUnits, sweetTableProducts, sweetTableStep } from "@/data/cake";
import { getSweetTableLineTotal, getSweetTableSubtotal, validateSweetTable } from "@/lib/cake";
import { formatPrice } from "@/lib/catalog";
import type { SweetTableOrder } from "@/types/cake";
import QuantityStepper from "../catalog/QuantityStepper";
import { Field, FieldError, fieldClass, outlineButtonClass, primaryButtonClass } from "./FormControls";

interface SweetTableSectionProps {
  value: SweetTableOrder | null;
  onConfirm: (order: SweetTableOrder) => void;
  onRemove: () => void;
}

export default function SweetTableSection({ value, onConfirm, onRemove }: SweetTableSectionProps) {
  const [editing, setEditing] = useState(false);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [theme, setTheme] = useState("");
  const [error, setError] = useState<string | null>(null);

  const startEditing = () => {
    setQuantities(value?.quantities ?? {});
    setTheme(value?.theme ?? "");
    setError(null);
    setEditing(true);
  };

  const changeQuantity = (productId: number, direction: 1 | -1) => {
    setQuantities((current) => {
      const next = (current[productId] ?? 0) + direction * sweetTableStep;
      return { ...current, [productId]: next < minSweetTableUnits ? 0 : next };
    });
  };

  const confirm = () => {
    const validationError = validateSweetTable(quantities);
    setError(validationError);
    if (validationError) return;
    onConfirm({ quantities, theme });
    setEditing(false);
  };

  const draftSubtotal = getSweetTableSubtotal({ quantities, theme }, sweetTableProducts);

  if (editing) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border-[1.5px] border-terracotta bg-cream p-4 sm:p-5">
        <p className="rounded-[10px] bg-[#fbeacb] px-3 py-2 text-[13.5px] text-amber-text">
          Precio por docena. Mínimo {minSweetTableUnits} unidades por producto.
        </p>
        <ul className="flex flex-col divide-y divide-line">
          {sweetTableProducts.map((product) => (
            <li key={product.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <div className="font-semibold">{product.name}</div>
                <div className="text-sm text-ink-soft">
                  {formatPrice(product.price)} {product.unit}
                </div>
              </div>
              <QuantityStepper
                size="sm"
                quantity={quantities[product.id] ?? 0}
                onDecrease={() => changeQuantity(product.id, -1)}
                onIncrease={() => changeQuantity(product.id, 1)}
              />
            </li>
          ))}
        </ul>

        <Field label="Temática de la mesa dulce" htmlFor="sweetTableTheme">
          <textarea
            id="sweetTableTheme"
            rows={3}
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
            placeholder="Ej.: cumpleaños de 5 años, tema unicornios en tonos pastel"
            className={`${fieldClass} py-3`}
          />
        </Field>

        <div aria-live="polite" className="flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-[15px] text-ink-soft">Subtotal mesa dulce</span>
          <span className="font-serif text-2xl">{formatPrice(draftSubtotal)}</span>
        </div>
        <FieldError id="sweetTable-error" message={error ?? undefined} />

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={confirm} className={primaryButtonClass}>
            Confirmar Mesa Dulce
          </button>
          <button type="button" onClick={() => setEditing(false)} className={outlineButtonClass}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  if (value) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-cream p-4 sm:p-5">
        <ul className="flex flex-col gap-1.5">
          {sweetTableProducts
            .filter((product) => (value.quantities[product.id] ?? 0) > 0)
            .map((product) => (
              <li key={product.id} className="flex justify-between gap-3">
                <span>
                  {product.name} <span className="text-ink-soft">× {value.quantities[product.id]}</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatPrice(getSweetTableLineTotal(product, value.quantities[product.id]))}
                </span>
              </li>
            ))}
        </ul>
        {value.theme && <p className="text-sm text-ink-soft">Temática: {value.theme}</p>}
        <p className="rounded-[10px] bg-[#fbeacb] px-3 py-2 text-[13.5px] text-amber-text">
          Con mesa dulce, el retiro requiere al menos {minDaysWithSweetTable} días de anticipación.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={startEditing} className={outlineButtonClass}>
            Editar mesa dulce
          </button>
          <button type="button" onClick={onRemove} className={outlineButtonClass}>
            Quitar mesa dulce
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-[15px] text-ink-soft">
        Sumá cupcakes, galletitas, brigadeiros y más a tu pedido. Requiere {minDaysWithSweetTable} días de anticipación.
      </p>
      <button type="button" onClick={startEditing} className={outlineButtonClass}>
        Sí, agregar una mesa dulce
      </button>
    </div>
  );
}
