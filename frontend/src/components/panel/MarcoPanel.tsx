"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { Boton } from "@/components/ui/Boton";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Logo } from "@/components/ui/Logo";
import { useCerrarSesion, useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { RUTAS } from "@/lib/rutas";
import { esDelPanel, type PerfilUsuario } from "@/types/auth";

const ENLACE_BASE =
  "rounded-lg px-3 py-2 text-sm font-semibold hover:bg-paper";

function Enlace({ href, actual, children }: { href: string; actual: string; children: string }) {
  const activo = actual === href || (href !== RUTAS.panel.inicio && actual.startsWith(href));
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`${ENLACE_BASE} ${activo ? "bg-blush text-terracotta-text" : "text-ink"}`}
    >
      {children}
    </Link>
  );
}

function Menu({ perfil, ruta }: { perfil: PerfilUsuario; ruta: string }) {
  // Mientras tenga la contraseña provisoria solo puede cambiarla: el servidor no le deja usar otra cosa.
  if (perfil.cambioObligatorio) return null;
  return (
    <nav aria-label="Secciones del panel" className="flex gap-1 md:flex-col">
      <Enlace href={RUTAS.panel.inicio} actual={ruta}>
        Inicio
      </Enlace>
      <Enlace href="/panel/punto-venta" actual={ruta}>
        Punto de venta
      </Enlace>
      <Enlace href="/panel/ventas" actual={ruta}>
        Ventas
      </Enlace>
      <Enlace href="/panel/solicitudes" actual={ruta}>
        Solicitudes
      </Enlace>
      <Enlace href="/panel/pedidos" actual={ruta}>
        Pedidos
      </Enlace>
      <Enlace href="/panel/produccion" actual={ruta}>
        Producción
      </Enlace>
      <Enlace href="/panel/clientes" actual={ruta}>
        Clientes
      </Enlace>
      <Enlace href="/panel/productos" actual={ruta}>
        Productos
      </Enlace>
      <Enlace href="/panel/vidriera" actual={ruta}>
        Vidriera
      </Enlace>
      <Enlace href="/panel/existencias" actual={ruta}>
        Existencias
      </Enlace>
      <Enlace href="/panel/insumos" actual={ruta}>
        Insumos
      </Enlace>
      <Enlace href="/panel/lotes-por-vencer" actual={ruta}>
        Lotes por vencer
      </Enlace>
      <Enlace href="/panel/proveedores" actual={ruta}>
        Proveedores
      </Enlace>
      <Enlace href="/panel/mi-perfil" actual={ruta}>
        Mi perfil
      </Enlace>
      {/* Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos. */}
      {perfil.rol === "Administrador" && (
        <>
          <Enlace href="/panel/cierre-caja" actual={ruta}>
            Cierre de caja
          </Enlace>
          <Enlace href="/panel/empleados" actual={ruta}>
            Usuarios
          </Enlace>
          <Enlace href="/panel/parametros" actual={ruta}>
            Parámetros
          </Enlace>
        </>
      )}
    </nav>
  );
}

/**
 * Marco de todas las pantallas internas. Pide el perfil al servidor y manda a quien no corresponda:
 * sin sesión o sin rol del panel, al ingreso; con contraseña provisoria, a cambiarla.
 */
export function MarcoPanel({ children }: { children: ReactNode }) {
  const router = useRouter();
  const ruta = usePathname();
  const sesion = useSesion();
  const cerrarSesion = useCerrarSesion();
  const perfil = sesion.data;

  const sinAcceso = sesion.isSuccess && (!perfil || !esDelPanel(perfil.rol));
  const debeCambiarLaClave =
    Boolean(perfil?.cambioObligatorio) && ruta !== RUTAS.panel.cambiarContrasena;

  useEffect(() => {
    if (sinAcceso) router.replace(RUTAS.panel.ingresar);
    else if (debeCambiarLaClave) router.replace(RUTAS.panel.cambiarContrasena);
  }, [sinAcceso, debeCambiarLaClave, router]);

  if (sesion.isPending) return <Cargando texto="Cargando el panel…" />;
  if (sesion.isError) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <EstadoError
          mensajes={comoErrorDeApi(sesion.error).mensajes}
          alReintentar={() => void sesion.refetch()}
        />
      </div>
    );
  }
  if (sinAcceso || !perfil || debeCambiarLaClave) {
    return <Cargando texto="Redirigiendo…" />;
  }

  function salir() {
    cerrarSesion.mutate(undefined, {
      onSettled: () => router.replace(RUTAS.tienda.inicio),
    });
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo destino={RUTAS.panel.inicio} />
            <span className="rounded-full bg-butter px-2.5 py-0.5 text-xs font-semibold text-amber-text">
              Panel interno
            </span>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-right text-sm leading-tight">
              <span className="block font-semibold">
                {perfil.nombre} {perfil.apellido}
              </span>
              <span className="block text-ink-soft">{perfil.rol}</span>
            </p>
            <Boton variante="secundario" onClick={salir} cargando={cerrarSesion.isPending}>
              Cerrar sesión
            </Boton>
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 md:flex-row">
        <aside className="md:w-48 md:shrink-0">
          <Menu perfil={perfil} ruta={ruta} />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
