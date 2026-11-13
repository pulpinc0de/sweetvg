"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boton } from "@/components/ui/Boton";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useCerrarSesion, useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import { RUTAS } from "@/lib/rutas";

const TARJETA =
  "flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta";

/** Mi perfil del cliente: sus datos y el acceso a sus pedidos, su historial y su cuenta. */
export function MiPerfil() {
  const router = useRouter();
  const sesion = useSesion();
  const cerrarSesion = useCerrarSesion();

  if (sesion.isPending) return <Cargando texto="Cargando tu perfil…" />;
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
      <header className="flex flex-col gap-1">
        <h1 id="titulo-perfil" className="font-serif text-3xl">
          Mi perfil
        </h1>
        <p className="text-ink-soft">Hola, {perfil.nombre}. Desde acá seguís tus pedidos y tus compras.</p>
      </header>

      <dl className="grid max-w-2xl gap-x-6 gap-y-3 rounded-xl border border-line bg-white p-5 sm:grid-cols-[11rem_1fr]">
        {datos.map(([titulo, valor]) => (
          <div key={titulo} className="contents">
            <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
            <dd className="break-words">{valor}</dd>
          </div>
        ))}
      </dl>

      <ul className="grid gap-4 sm:grid-cols-2">
        <li>
          <Link href="/mis-pedidos" className={TARJETA}>
            <span className="font-serif text-xl">Mis pedidos</span>
            <span className="text-sm text-ink-soft">
              Tus solicitudes y compras en curso, con su estado y sus pagos.
            </span>
          </Link>
        </li>
        <li>
          <Link href="/cuenta/historial" className={TARJETA}>
            <span className="font-serif text-xl">Historial de compras</span>
            <span className="text-sm text-ink-soft">Todo lo que ya compraste y retiraste.</span>
          </Link>
        </li>
        <li>
          <Link href="/cuenta/cambiar-contrasena" className={TARJETA}>
            <span className="font-serif text-xl">Cambiar contraseña</span>
            <span className="text-sm text-ink-soft">Elegí una contraseña nueva para tu cuenta.</span>
          </Link>
        </li>
      </ul>

      <div>
        <Boton
          variante="secundario"
          cargando={cerrarSesion.isPending}
          onClick={() =>
            cerrarSesion.mutate(undefined, { onSettled: () => router.replace(RUTAS.tienda.inicio) })
          }
        >
          Cerrar sesión
        </Boton>
      </div>
    </section>
  );
}
