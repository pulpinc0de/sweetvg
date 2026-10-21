"use client";

import { useCallback, useMemo, useState } from "react";
import type { CartLine, Product, ToastMessage } from "@/types/catalog";

export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const addProduct = useCallback(
    (product: Product, quantity: number) => {
      const current = lines.find((line) => line.product.id === product.id)?.quantity ?? 0;
      const available = product.stock - current;
      if (available <= 0) {
        setToast({
          kind: "noStock",
          detail: `Ya tenés ${current} en el carrito. No quedan más unidades disponibles de este producto.`,
        });
        return;
      }
      const added = Math.min(quantity, available);
      setLines((prev) =>
        current === 0
          ? [...prev, { product, quantity: added }]
          : prev.map((line) =>
              line.product.id === product.id ? { ...line, quantity: line.quantity + added } : line,
            ),
      );
      setToast(
        added < quantity
          ? {
              kind: "noStock",
              detail: `Ya tenés ${current + added} en el carrito. No quedan más unidades disponibles de este producto.`,
            }
          : { kind: "added" },
      );
    },
    [lines],
  );

  const changeQuantity = useCallback((productId: number, delta: number) => {
    setLines((prev) =>
      prev.flatMap((line) => {
        if (line.product.id !== productId) return [line];
        const quantity = Math.min(line.quantity + delta, line.product.stock);
        return quantity > 0 ? [{ ...line, quantity }] : [];
      }),
    );
  }, []);

  const removeProduct = useCallback((productId: number) => {
    setLines((prev) => prev.filter((line) => line.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => setLines([]), []);
  const dismissToast = useCallback(() => setToast(null), []);

  const total = useMemo(
    () => lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
    [lines],
  );
  const count = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);

  return { lines, total, count, toast, addProduct, changeQuantity, removeProduct, clearCart, dismissToast };
}
