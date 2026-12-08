"use client";

import { History, KeyRound, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { BotonCerrarSesion } from "@/components/auth/BotonCerrarSesion";
import { buttonVariants } from "@/components/primitivos/button";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import { cn } from "@/lib/utils";

const TARJETA =
  "flex h-full flex-col gap-2 rounded-2xl border border-border bg-muted p-5 transition-all duration-300 hover:border-terracotta motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-md";

/** Cada bloque del perfil entra un poquito después que el anterior (se apaga con "reducir movimiento"). */
const entra = (segundos: number) => ({ "--retraso": `${segundos}s` }) as CSSProperties;

/** Mi perfil del cliente: sus datos y el acceso a sus pedidos, su historial y su cuenta. */
export function MiPerfil() {
  const sesion = useSesion();

  if (sesion.isPending) return <Cargando texto="Cargando tu perfil…" sobreFondoOscuro />;
  if (sesion.isError || !sesion.data) {
    return (
      <EstadoError
        mensajes={sesion.error ? comoErrorDeApi(sesion.error).mensajes : ["Ingresá para ver tu perfil."]}
        alReintentar={() => void sesion.refetch()}
      />
    );
  }
  const perfil = sesion.data;
  const datos: [string, string][] = [
    ["Nombre", `${perfil.nombre} ${perfil.apellido}`],
    ["Correo electrónico", comoTexto(perfil.email)],
    ["Teléfono", comoTexto(perfil.telefono, "Sin teléfono")],
  ];

  return (
    <section aria-labelledby="titulo-perfil" className="flex flex-col gap-6">
      <header className="aparece flex flex-col gap-1" style={entra(0)}>
        <h1 id="titulo-perfil" className="font-serif text-3xl">
          Mi perfil
        </h1>
        <p className="text-beige/80">Hola, {perfil.nombre}. Desde acá seguís tus pedidos y tus compras.</p>
      </header>

      <div
        className="aparece flex max-w-2xl flex-col gap-5 rounded-2xl border border-border bg-card p-5"
        style={entra(0.12)}
      >
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[11rem_1fr]">
          {datos.map(([titulo, valor]) => (
            <div key={titulo} className="contents">
              <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
              <dd className="break-words">{valor}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-border pt-4">
          <Link
            href="/cuenta/cambiar-contrasena"
            className={cn(buttonVariants({ variant: "outline" }), "h-auto min-h-11 gap-2 bg-card px-5 py-2 font-semibold hover:bg-secondary")}
          >
            <KeyRound aria-hidden="true" className="size-4" />
            Cambiar contraseña
          </Link>
        </div>
      </div>

      <ul className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <li className="aparece" style={entra(0.26)}>
          <Link href="/mis-pedidos" className={TARJETA}>
            <span className="flex items-center gap-2 font-serif text-xl">
              <ShoppingBag aria-hidden="true" className="size-5 text-terracotta-text" />
              Mis pedidos
            </span>
            <span className="text-sm text-ink-soft">
              Tus pedidos y compras en curso, con su estado y sus pagos.
            </span>
          </Link>
        </li>
        <li className="aparece" style={entra(0.38)}>
          <Link href="/cuenta/historial" className={TARJETA}>
            <span className="flex items-center gap-2 font-serif text-xl">
              <History aria-hidden="true" className="size-5 text-terracotta-text" />
              Historial de compras
            </span>
            <span className="text-sm text-ink-soft">Todo lo que ya compraste y retiraste.</span>
          </Link>
        </li>
      </ul>

      <div className="aparece" style={entra(0.5)}>
        <BotonCerrarSesion />
      </div>
    </section>
  );
}
