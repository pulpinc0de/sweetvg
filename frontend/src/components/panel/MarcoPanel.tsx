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
  "rounded-xl px-3 py-2 text-sm font-semibold transition-colors";

function Enlace({
  href,
  actual,
  children,
}: {
  href: string;
  actual: string;
  children: string;
}) {
  const activo = actual === href || (href !== RUTAS.panel.inicio && actual.startsWith(href));
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`${ENLACE_BASE} ${activo ? "bg-primary text-primary-foreground" : "text-ink hover:bg-card/70"}`}
    >
      {children}
    </Link>
  );
}

/**
 * Bloque del menú: en escritorio, título arriba y línea separadora entre bloques;
 * en celular, el menú es una fila, así que el separador es una línea vertical y no hay título.
 */
function Grupo({ titulo, primero, children }: { titulo: string; primero?: boolean; children: ReactNode }) {
  return (
    <>
      {!primero && (
        <span
          aria-hidden="true"
          className="mx-1 w-px self-stretch bg-border md:mx-0 md:my-2 md:h-px md:w-full md:self-auto"
        />
      )}
      <div role="group" aria-label={titulo} className="flex gap-1 md:flex-col">
        <p className="hidden px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-ink-soft md:block">
          {titulo}
        </p>
        {children}
      </div>
    </>
  );
}

function Menu({ perfil, ruta }: { perfil: PerfilUsuario; ruta: string }) {
  // Mientras tenga la contraseña provisoria solo puede cambiarla: el servidor no le deja usar otra cosa.
  if (perfil.cambioObligatorio) return null;
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = perfil.rol === "Administrador";
  return (
    <nav
      aria-label="Secciones del panel"
      className="flex flex-wrap items-center gap-1 md:flex-col md:items-stretch"
    >
      <Grupo titulo="Principal" primero>
        <Enlace href={RUTAS.panel.inicio} actual={ruta}>
          Inicio
        </Enlace>
        <Enlace href="/panel/punto-venta" actual={ruta}>
          Punto de venta
        </Enlace>
        <Enlace href="/panel/ventas" actual={ruta}>
          Ventas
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
      </Grupo>
      <Grupo titulo="Catálogo y stock">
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
        {esAdministrador && (
          <Enlace href="/panel/cotizaciones" actual={ruta}>
            Cotizaciones
          </Enlace>
        )}
        {esAdministrador && (
          <Enlace href="/panel/historico-precios" actual={ruta}>
            Histórico de precios
          </Enlace>
        )}
      </Grupo>
      {esAdministrador && (
        <Grupo titulo="Administración">
          <Enlace href="/panel/cierre-caja" actual={ruta}>
            Cierre de caja
          </Enlace>
          <Enlace href="/panel/reportes" actual={ruta}>
            Reportes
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
        </Grupo>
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
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-beige">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo destino={RUTAS.panel.inicio} />
            <span className="rounded-full bg-oliva-claro px-2.5 py-0.5 text-xs font-semibold text-bosque">
              Panel interno
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/panel/mi-perfil"
              aria-label={`Mi perfil: ${perfil.nombre} ${perfil.apellido}, ${perfil.rol}`}
              className="rounded-xl px-2 py-1 text-right text-sm leading-tight hover:bg-card/70"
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
        <aside className="rounded-2xl border border-border bg-beige p-3 md:sticky md:top-6 md:w-56 md:shrink-0 md:self-start">
          <Menu perfil={perfil} ruta={ruta} />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
