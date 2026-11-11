"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boton } from "@/components/ui/Boton";
import { Logo } from "@/components/ui/Logo";
import { useCarrito } from "@/hooks/useCarrito";
import { useCerrarSesion, useSesion } from "@/hooks/useSesion";
import { RUTAS } from "@/lib/rutas";
import { esDelPanel } from "@/types/auth";

const ENLACE = "rounded-lg px-3 py-2 text-sm font-semibold text-terracotta-text hover:bg-paper";

/** Encabezado de la tienda: según haya sesión o no, ofrece ingresar o el menú de la persona. */
export function EncabezadoTienda() {
  const router = useRouter();
  const sesion = useSesion();
  const cerrarSesion = useCerrarSesion();
  const perfil = sesion.data;
  const esCliente = perfil?.rol === "Cliente";
  const carrito = useCarrito(esCliente);
  const unidades = carrito.data?.cantidadTotal ?? 0;

  function salir() {
    cerrarSesion.mutate(undefined, {
      onSettled: () => router.replace(RUTAS.tienda.ingresar),
    });
  }

  return (
    <header className="border-b border-line bg-white">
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
                  Carrito
                  {unidades > 0 && (
                    <span
                      aria-label={`${unidades} ${unidades === 1 ? "unidad" : "unidades"} en el carrito`}
                      className="ml-1.5 inline-block min-w-6 rounded-full bg-terracotta px-1.5 py-0.5 text-center text-xs font-bold text-white"
                    >
                      {unidades}
                    </span>
                  )}
                </Link>
              )}
              {esCliente && (
                <Link href="/mis-pedidos" className={ENLACE}>
                  Mis pedidos
                </Link>
              )}
              {esCliente && (
                <Link href="/cuenta/historial" className={ENLACE}>
                  Historial de compras
                </Link>
              )}
              <Link href="/cuenta/cambiar-contrasena" className={ENLACE}>
                Cambiar contraseña
              </Link>
              <Boton variante="texto" onClick={salir} cargando={cerrarSesion.isPending}>
                Cerrar sesión
              </Boton>
            </>
          ) : (
            <>
              <Link href={RUTAS.tienda.ingresar} className={ENLACE}>
                Ingresar
              </Link>
              <Link
                href={RUTAS.tienda.registro}
                className="rounded-lg bg-terracotta px-3 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark"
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
