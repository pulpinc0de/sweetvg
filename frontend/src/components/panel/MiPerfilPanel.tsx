"use client";

import Link from "next/link";
import { BotonCerrarSesion } from "@/components/auth/BotonCerrarSesion";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { comoTexto } from "@/lib/formularios";
import { RUTAS } from "@/lib/rutas";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-4xl border border-input px-5 py-2 text-sm font-semibold hover:bg-secondary";

/**
 * Mi perfil del personal: sus datos, el cambio de contraseña y el cierre de sesión. El
 * Administrador puede editar sus datos desde su ficha de usuario; el Empleado se los pide a él.
 */
export function MiPerfilPanel() {
  const sesion = useSesion();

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
  const esAdministrador = perfil.rol === "Administrador";
  const datos: [string, string][] = [
    ["Nombre", `${perfil.nombre} ${perfil.apellido}`],
    ["Correo electrónico", comoTexto(perfil.email)],
    ["Teléfono", comoTexto(perfil.telefono, "Sin teléfono")],
    ["Rol", perfil.rol],
  ];

  return (
    <section aria-labelledby="titulo-perfil" className="flex flex-col gap-6">
      <h1 id="titulo-perfil" className="font-serif text-3xl">
        Mi perfil
      </h1>
      <dl className="grid max-w-2xl gap-x-6 gap-y-3 rounded-2xl border border-border bg-muted p-5 sm:grid-cols-[11rem_1fr]">
        {datos.map(([titulo, valor]) => (
          <div key={titulo} className="contents">
            <dt className="text-sm font-semibold text-ink-soft">{titulo}</dt>
            <dd className="break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-3">
        {/* Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos. */}
        {esAdministrador && (
          <Link href={`/panel/empleados/${perfil.personaId}`} className={ENLACE}>
            Editar mis datos
          </Link>
        )}
        <Link href={RUTAS.panel.cambiarContrasena} className={ENLACE}>
          Cambiar contraseña
        </Link>
        <BotonCerrarSesion />
      </div>
      {!esAdministrador && (
        <p className="max-w-xl text-sm text-ink-soft">
          Para cambiar tu nombre, tu correo o tu teléfono, pedíselo al Administrador.
        </p>
      )}
    </section>
  );
}
