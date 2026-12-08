"use client";

import { ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import MetisText from "@/components/animata/text/metis-text";
import { NumberTicker } from "@/components/motion/number-ticker";
import { BotonCerrarSesion } from "@/components/auth/BotonCerrarSesion";
import { buttonVariants } from "@/components/primitivos/button";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils";
import { useCarritoLateral } from "@/components/carrito/CarritoLateral";
import { useCarrito } from "@/hooks/useCarrito";
import { useSesion } from "@/hooks/useSesion";
import { RUTAS } from "@/lib/rutas";
import { esDelPanel } from "@/types/auth";

const ENLACE = cn(buttonVariants({ variant: "ghost" }), "group h-auto gap-2 px-4 py-2 font-semibold text-terracotta-text hover:bg-transparent");

const SECCIONES = [
  { href: "/", texto: "Inicio" },
  { href: "/#mas-vendidos", texto: "Más vendidos" },
  { href: "/vidriera", texto: "Vidriera" },
  { href: "/#nosotros", texto: "Nosotros" },
  { href: "/#preguntas-frecuentes", texto: "Preguntas frecuentes" },
] as const;

/** Las secciones de la tienda. `ruta` es la que se está viendo, para resaltarla. */
function ListaDeSecciones({ ruta }: { ruta: string }) {
  return (
    <nav aria-label="Secciones de la tienda" className="order-3 flex w-full justify-center xl:order-2 xl:w-auto">
      <ul className="flex flex-wrap items-center justify-center gap-1">
        {SECCIONES.map(({ href, texto }) => {
          const actual = href === "/" ? ruta === "/" : ruta.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={actual ? "page" : undefined}
                className={cn(
                  "group inline-flex min-h-10 items-center rounded-md px-4 text-sm font-semibold",
                  actual ? "text-terracotta-text" : "text-ink",
                )}
              >
                <MetisText groupHover>{texto}</MetisText>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SeccionesConRuta() {
  return <ListaDeSecciones ruta={usePathname() ?? ""} />;
}

/**
 * Las secciones de la tienda. La ruta actual se conoce recién en el navegador: mientras tanto
 * (y al generar la página) se muestran sin resaltar ninguna.
 */
function Secciones() {
  return (
    <Suspense fallback={<ListaDeSecciones ruta="" />}>
      <SeccionesConRuta />
    </Suspense>
  );
}

/** Encabezado de la tienda: según haya sesión o no, ofrece ingresar o el menú de la persona. */
export function EncabezadoTienda() {
  const sesion = useSesion();
  const perfil = sesion.data;
  const esCliente = perfil?.rol === "Cliente";
  const carrito = useCarrito(esCliente);
  const unidades = carrito.data?.cantidadTotal ?? 0;
  const { abrir: abrirCarrito } = useCarritoLateral();


  return (
    <header className="sticky top-0 z-30 border-b border-border bg-beige">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 xl:flex-nowrap">
        <span className="order-1">
          <Logo />
        </span>
        <Secciones />
        <nav aria-label="Cuenta" className="order-2 flex items-center gap-1 xl:order-3">
          {sesion.isPending ? null : perfil ? (
            <>
              <span className="mr-2 hidden text-sm text-ink-soft md:inline">
                Hola, {perfil.nombre}
              </span>
              {esDelPanel(perfil.rol) && (
                <Link href={RUTAS.panel.inicio} className={ENLACE}>
                  <MetisText groupHover>Ir al panel</MetisText>
                </Link>
              )}
              {esCliente && (
                <button type="button" onClick={abrirCarrito} aria-haspopup="dialog" className={ENLACE}>
                  <ShoppingCart aria-hidden="true" className="size-5" />
                  <MetisText groupHover>Carrito</MetisText>
                  {unidades > 0 && (
                    <span
                      aria-label={`${unidades} ${unidades === 1 ? "unidad" : "unidades"} en el carrito`}
                      className="inline-block min-w-6 rounded-full bg-terracotta px-1.5 py-0.5 text-center text-xs font-bold text-white"
                    >
                      <NumberTicker valor={unidades} />
                    </span>
                  )}
                </button>
              )}
              {esCliente ? (
                // Mis pedidos, el historial, la contraseña y el cierre de sesión están en Mi perfil.
                <Link href="/cuenta" className={ENLACE}>
                  <UserRound aria-hidden="true" className="size-5" />
                  <MetisText groupHover>Mi perfil</MetisText>
                </Link>
              ) : (
                <BotonCerrarSesion variante="texto" />
              )}
            </>
          ) : (
            <>
              <Link href={RUTAS.tienda.ingresar} className={ENLACE}>
                <MetisText groupHover>Ingresar</MetisText>
              </Link>
              <Link
                href={RUTAS.tienda.registro}
                className={cn(buttonVariants(), "brillo h-auto px-4 py-2 font-semibold hover:bg-terracotta-dark")}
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
