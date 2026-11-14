"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { BotonCerrarSesion } from "@/components/auth/BotonCerrarSesion";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { Logo } from "@/components/ui/Logo";
import { useSesion } from "@/hooks/useSesion";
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
      {/* Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos. */}
      {perfil.rol === "Administrador" && (
        <>
          <Enlace href="/panel/cierre-caja" actual={ruta}>
            Cierre de caja
          </Enlace>
          <Enlace href="/panel/reportes" actual={ruta}>
            Reportes
          </Enlace>
          <Enlace href="/panel/historico-precios" actual={ruta}>
            Histórico de precios
          </Enlace>
          <Enlace href="/panel/empleados" actual={ruta}>
            Usuarios
          </Enlace>
          <Enlace href="/panel/parametros" actual={ruta}>
            Parámetros
          </Enlace>
          <Enlace href="/panel/periodos-no-laborables" actual={ruta}>
            Días no laborables
          </Enlace>
          <Enlace href="/panel/campana-reactivacion" actual={ruta}>
            Campaña de reactivación
          </Enlace>
          <Enlace href="/panel/auditoria" actual={ruta}>
            Auditoría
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
            <Link
              href="/panel/mi-perfil"
              aria-label={`Mi perfil: ${perfil.nombre} ${perfil.apellido}, ${perfil.rol}`}
              className="rounded-lg px-2 py-1 text-right text-sm leading-tight hover:bg-paper"
            >
              <span className="block font-semibold text-terracotta-text">Mi perfil</span>
              <span className="block text-ink-soft">
                {perfil.nombre} · {perfil.rol}
              </span>
            </Link>
            <BotonCerrarSesion />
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
