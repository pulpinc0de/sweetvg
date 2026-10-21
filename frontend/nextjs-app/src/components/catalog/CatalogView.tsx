"use client";

import { useEffect, useMemo, useState } from "react";
import { productGroups } from "@/data/products";
import { useCart } from "@/hooks/useCart";
import { filterGroups } from "@/lib/catalog";
import type { UserRole } from "@/types/catalog";
import CartDrawer from "./CartDrawer";
import CategoryChips from "./CategoryChips";
import ClosedBanner from "./ClosedBanner";
import EmptyState from "./EmptyState";
import FeaturedAccess from "./FeaturedAccess";
import Header from "./Header";
import ProductGroupSection from "./ProductGroupSection";
import Toast from "./Toast";

const allCategory = "Todos";
const categories = [allCategory, ...productGroups.map((group) => group.title)];
const toastDurationMs = 4000;

export default function CatalogView() {
  // Sin backend de autenticación todavía: el rol se alterna desde el header.
  const [role, setRole] = useState<UserRole>("anon");
  const [category, setCategory] = useState(allCategory);
  const [search, setSearch] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const cart = useCart();
  const { toast, dismissToast, clearCart } = cart;

  const visibleGroups = useMemo(
    () => filterGroups(productGroups, category, search),
    [category, search],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismissToast, toastDurationMs);
    return () => clearTimeout(timer);
  }, [toast, dismissToast]);

  const handleLogout = () => {
    setRole("anon");
    setCartOpen(false);
    clearCart();
  };

  const resetFilters = () => {
    setSearch("");
    setCategory(allCategory);
  };

  const openCartFromToast = () => {
    dismissToast();
    setCartOpen(true);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <ClosedBanner />
      <Header
        role={role}
        cartCount={cart.count}
        search={search}
        onSearchChange={setSearch}
        onOpenCart={() => setCartOpen(true)}
        onLogin={() => setRole("client")}
        onLogout={handleLogout}
      />

      <main className="px-4 pb-10 pt-7 sm:px-7 lg:px-12 lg:pb-12 lg:pt-9">
        <FeaturedAccess role={role} />
        <CategoryChips categories={categories} selected={category} onSelect={setCategory} />

        {visibleGroups.length > 0 ? (
          visibleGroups.map((group) => (
            <ProductGroupSection key={group.title} group={group} role={role} onAddToCart={cart.addProduct} />
          ))
        ) : search.trim() ? (
          <EmptyState
            title={`No encontramos “${search.trim()}”.`}
            description="Revisá cómo lo escribiste o probá con otra palabra, por ejemplo “torta” o “alfajor”."
            actionLabel="Ver todo el catálogo"
            onAction={resetFilters}
          />
        ) : (
          <EmptyState
            title="No hay productos disponibles para mostrar en este momento."
            description="Estamos horneando novedades. Volvé a visitarnos en unos días."
          />
        )}

        <p className="text-[13px] text-ink-soft">Productos y precios de ejemplo.</p>
      </main>

      {role === "client" && cartOpen && (
        <CartDrawer
          lines={cart.lines}
          total={cart.total}
          count={cart.count}
          onClose={() => setCartOpen(false)}
          onChangeQuantity={cart.changeQuantity}
          onRemove={cart.removeProduct}
        />
      )}
      {toast && !cartOpen && <Toast toast={toast} onViewCart={openCartFromToast} />}
    </div>
  );
}
