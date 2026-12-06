"use client";

import { ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";
import { BotonCerrarSesion } from "@/components/auth/BotonCerrarSesion";
import { buttonVariants } from "@/components/primitivos/button";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils";
import { useCarrito } from "@/hooks/useCarrito";
import { useSesion } from "@/hooks/useSesion";
import { RUTAS } from "@/lib/rutas";
import { esDelPanel } from "@/types/auth";

const ENLACE = cn(buttonVariants({ variant: "ghost" }), "h-auto gap-2 px-4 py-2 font-semibold text-terracotta-text hover:bg-card/70");

/** Encabezado de la tienda: según haya sesión o no, ofrece ingresar o el menú de la persona. */
export function EncabezadoTienda() {
  const sesion = useSesion();
  const perfil = sesion.data;
  const esCliente = perfil?.rol === "Cliente";
  const carrito = useCarrito(esCliente);
  const unidades = carrito.data?.cantidadTotal ?? 0;


  return (
    <header className="border-b border-border bg-beige">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Logo />
        <nav aria-label="Cuenta" className="flex items-center gap-1">
          {sesion.isPending ? null : perfil ? (
            <>
              <span className="mr-2 hidden text-sm text-ink-soft md:inline">
                Hola, {perfil.nombre}
              </span>
              {esDelPanel(perfil.rol) && (
                <Link href={RUTAS.panel.inicio} className={ENLACE}>
                  Ir al panel
                </Link>
              )}
              {esCliente && (
                <Link href="/carrito" className={ENLACE}>
                  <ShoppingCart aria-hidden="true" className="size-5" />
                  Carrito
                  {unidades > 0 && (
                    <span
                      aria-label={`${unidades} ${unidades === 1 ? "unidad" : "unidades"} en el carrito`}
                      className="inline-block min-w-6 rounded-full bg-terracotta px-1.5 py-0.5 text-center text-xs font-bold text-white"
                    >
                      {unidades}
                    </span>
                  )}
                </Link>
              )}
              {esCliente ? (
                // Mis pedidos, el historial, la contraseña y el cierre de sesión están en Mi perfil.
                <Link href="/cuenta" className={ENLACE}>
                  <UserRound aria-hidden="true" className="size-5" />
                  Mi perfil
                </Link>
              ) : (
                <BotonCerrarSesion variante="texto" />
              )}
            </>
          ) : (
            <>
              <Link href={RUTAS.tienda.ingresar} className={ENLACE}>
                Ingresar
              </Link>
              <Link
                href={RUTAS.tienda.registro}
                className={cn(buttonVariants(), "h-auto px-4 py-2 font-semibold hover:bg-terracotta-dark")}
              >
                Crear cuenta
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
