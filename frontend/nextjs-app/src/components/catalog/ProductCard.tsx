"use client";

import { useState } from "react";
import { formatPrice, isLowStock, isOutOfStock, stripedBackground } from "@/lib/catalog";
import type { Product, UserRole } from "@/types/catalog";
import { LockIcon } from "./Icons";
import QuantityStepper from "./QuantityStepper";

interface ProductCardProps {
  variants: Product[];
  role: UserRole;
  onAddToCart: (product: Product, quantity: number) => void;
}

function getStockTag(product: Product) {
  if (isOutOfStock(product)) return { text: "Sin stock", className: "bg-[#eadcd7] text-[#6b3f33]", dot: "#6b3f33" };
  if (isLowStock(product)) return { text: "Últimas unidades", className: "bg-[#f8e1ae] text-[#6b4200]", dot: "#6b4200" };
  return { text: "Disponible", className: "bg-[#dce8cf] text-[#2f4d1f]", dot: "#2f4d1f" };
}

const primaryButton =
  "min-h-12 w-full rounded-full bg-terracotta px-4 text-[15px] font-semibold text-white hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-45";

export default function ProductCard({ variants, role, onAddToCart }: ProductCardProps) {
  const [quantity, setQuantity] = useState(1);
  const [variantId, setVariantId] = useState(variants[0].id);
  const product = variants.find((variant) => variant.id === variantId) ?? variants[0];
  const tag = getStockTag(product);
  const outOfStock = isOutOfStock(product);
  const maxQuantity = Math.max(product.stock, 1);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[20px] border border-line bg-paper">
      <div
        className="relative flex aspect-[4/3] items-end px-3 py-2.5"
        style={{ background: stripedBackground(product.tint, 14) }}
      >
        <span className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full py-1 pl-2.5 pr-3 text-[13px] font-semibold ${tag.className}`}>
          <span className="size-2 rounded-full" style={{ background: tag.dot }} />
          {tag.text}
        </span>
        <span className="font-mono text-[11px] font-medium text-[#7a5a44]">foto · {product.name}</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 px-5 pb-5 pt-[18px]">
        <h3 className="font-serif text-[22px] leading-[1.15]">{product.name}</h3>
        <p className="line-clamp-2 min-h-11 text-[15px] leading-[1.45] text-ink-soft">{product.description}</p>
        {variants.length > 1 && (
          <div role="radiogroup" aria-label="Presentación" className="flex rounded-full border-[1.5px] border-line-strong p-0.5">
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                role="radio"
                aria-checked={variant.id === product.id}
                onClick={() => {
                  setVariantId(variant.id);
                  setQuantity(1);
                }}
                className={`min-h-10 flex-1 rounded-full px-3 text-sm font-semibold ${
                  variant.id === product.id ? "bg-ink text-cream" : "text-ink hover:bg-blush"
                }`}
              >
                {variant.variantLabel}
              </button>
            ))}
          </div>
        )}
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-serif text-[26px] leading-none">{formatPrice(product.price)}</span>
          <span className="text-sm text-ink-soft">{product.unit}</span>
        </div>
        {product.kind === "mesa" && (
          <p className="rounded-[10px] bg-[#fbeacb] px-3 py-2 text-[13.5px] text-amber-text">
            Precio por docena. Mínimo 6 unidades.
          </p>
        )}

        <div className="mt-auto pt-3">
          {role === "anon" && (
            <p className="flex items-center gap-2 border-t border-dashed border-[#dcc6af] pt-3 text-sm text-ink-soft">
              <LockIcon size={16} className="flex-none" />
              Iniciá sesión para comprar o hacer pedidos
            </p>
          )}
          {role === "client" && product.kind === "std" && (
            <div className="flex flex-wrap items-center gap-2.5">
              <QuantityStepper
                quantity={quantity}
                disabled={outOfStock}
                onDecrease={() => setQuantity((q) => Math.max(1, q - 1))}
                onIncrease={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
              />
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onAddToCart(product, quantity)}
                className={`${primaryButton} flex-[1_1_140px]`}
              >
                Agregar al Carrito
              </button>
            </div>
          )}
          {role === "client" && product.kind === "mesa" && (
            <button
              type="button"
              className="min-h-12 w-full rounded-full border-[1.5px] border-terracotta px-4 text-[15px] font-semibold text-terracotta-text hover:bg-blush"
            >
              Solicitar Mesa Dulce
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
