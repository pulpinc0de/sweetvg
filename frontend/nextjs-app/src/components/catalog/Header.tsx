"use client";

import { useState } from "react";
import type { UserRole } from "@/types/catalog";
import { BagIcon, ChevronDownIcon, SearchIcon } from "./Icons";

interface HeaderProps {
  role: UserRole;
  cartCount: number;
  search: string;
  onSearchChange: (value: string) => void;
  onOpenCart: () => void;
  onLogin: () => void;
  onLogout: () => void;
}

const outlineButton =
  "min-h-12 rounded-full border-[1.5px] border-terracotta px-[18px] text-[15px] font-semibold text-terracotta-text hover:bg-blush";
const menuItem = "flex min-h-11 items-center rounded-[10px] p-3 font-medium hover:bg-blush";

export default function Header({
  role,
  cartCount,
  search,
  onSearchChange,
  onOpenCart,
  onLogin,
  onLogout,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isClient = role === "client";

  return (
    <header className="relative flex flex-wrap items-center gap-x-5 gap-y-4 border-b border-line bg-cream px-4 py-4 sm:px-7 lg:px-12 lg:py-[18px]">
      <span className="font-serif text-[32px] leading-none">
        Sweet<span className="text-terracotta">VG</span>
      </span>

      <label className="relative block max-w-[560px] flex-[1_1_240px]">
        <span className="sr-only">Buscar productos</span>
        <SearchIcon className="absolute left-4 top-3.5 text-[#8a6a58]" />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscá una torta, un alfajor…"
          className="h-12 w-full rounded-full border border-line-strong bg-paper pl-[46px] pr-[18px] text-base text-ink focus:border-terracotta focus:outline-2 focus:outline-[#f2c9b8]"
        />
      </label>

      <div className="ml-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Carrito"
          disabled={!isClient}
          onClick={onOpenCart}
          className={`relative flex size-12 items-center justify-center rounded-full border ${
            isClient
              ? "border-terracotta-text text-terracotta-text hover:bg-blush"
              : "cursor-not-allowed border-[#a79a90] text-[#a79a90]"
          }`}
        >
          <BagIcon size={22} />
          {isClient && cartCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-terracotta px-1 text-[12.5px] font-semibold text-white">
              {cartCount}
            </span>
          )}
        </button>

        {isClient ? (
          <button
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex min-h-12 items-center gap-2.5 rounded-full border border-line-strong bg-paper py-0 pl-1.5 pr-3.5 text-[15px] font-semibold hover:border-terracotta"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-[#f3d1c6] font-serif text-terracotta-text">M</span>
            Maribel
            <ChevronDownIcon size={16} />
          </button>
        ) : (
          <>
            <button type="button" onClick={onLogin} className={outlineButton}>Iniciar Sesión</button>
            <button
              type="button"
              onClick={onLogin}
              className="min-h-12 rounded-full bg-terracotta px-[18px] text-[15px] font-semibold text-white hover:bg-terracotta-dark"
            >
              Crear Cuenta
            </button>
          </>
        )}
      </div>

      {isClient && menuOpen && (
        <div className="absolute right-4 top-[76px] z-[6] flex w-[260px] flex-col rounded-2xl border border-line-strong bg-paper p-2.5 shadow-[0_12px_32px_rgba(74,47,34,.16)] sm:right-7 lg:right-12">
          <div className="mb-1.5 border-b border-line px-3 pb-3 pt-2.5">
            <div className="font-serif text-xl">Maribel Pereyra</div>
            <div className="text-[13.5px] text-ink-soft">Cuenta de cliente</div>
          </div>
          <a href="#" className={menuItem}>Mis Pedidos</a>
          <a href="#" className={menuItem}>Historial de Compras</a>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onLogout();
            }}
            className={`${menuItem} text-left font-semibold text-terracotta-text`}
          >
            Cerrar Sesión
          </button>
        </div>
      )}
    </header>
  );
}
