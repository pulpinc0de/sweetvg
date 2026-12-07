"use client";

import {
  Boxes,
  CalendarClock,
  CalendarOff,
  ChartColumn,
  ChefHat,
  ClipboardList,
  House,
  Megaphone,
  Menu as IconoMenu,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  UserCog,
  UserRound,
  Users,
  Package,
  FileText,
  Wallet,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { BotonCerrarSesion } from "@/components/auth/BotonCerrarSesion";
import { buttonVariants } from "@/components/primitivos/button";
import { Cargando, EstadoError } from "@/components/ui/Estados";
import { useSesion } from "@/hooks/useSesion";
import { comoErrorDeApi } from "@/lib/errores";
import { RUTAS } from "@/lib/rutas";
import { cn } from "@/lib/utils";
import { esDelPanel, type PerfilUsuario } from "@/types/auth";

/** En pantallas angostas el menú es un panel que se abre encima del contenido. */
const esPantallaAngosta = () =>
  typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches === true;

function Enlace({
  href,
  actual,
  icono: Icono,
  plegado,
  alNavegar,
  children,
}: {
  href: string;
  actual: string;
  icono: LucideIcon;
  plegado: boolean;
  alNavegar: () => void;
  children: string;
}) {
  const activo = actual === href || (href !== RUTAS.panel.inicio && actual.startsWith(href));
  return (
    <Link
      href={href}
      title={plegado ? children : undefined}
      aria-current={activo ? "page" : undefined}
      onClick={alNavegar}
      className={cn(
        "flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold transition-colors",
        plegado && "justify-center px-0",
        activo ? "bg-primary text-primary-foreground" : "text-beige hover:bg-beige/10",
      )}
    >
      <Icono aria-hidden="true" className="size-5 shrink-0" />
      <span className={cn("truncate", plegado && "sr-only")}>{children}</span>
    </Link>
  );
}

/** Bloque del menú: con el título arriba si está desplegado y una línea fina si está plegado. */
function Grupo({
  titulo,
  primero,
  plegado,
  children,
}: {
  titulo: string;
  primero?: boolean;
  plegado: boolean;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={titulo} className="flex flex-col gap-0.5">
      {!primero && plegado && <span aria-hidden="true" className="mx-3 mb-2 mt-1 h-px bg-rosado/50" />}
      {!plegado && (
        <p className={cn("px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-rosado", !primero && "pt-4")}>
          {titulo}
        </p>
      )}
      {children}
    </div>
  );
}

function Menu({
  perfil,
  ruta,
  plegado,
  alNavegar,
}: {
  perfil: PerfilUsuario;
  ruta: string;
  plegado: boolean;
  alNavegar: () => void;
}) {
  // Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos.
  const esAdministrador = perfil.rol === "Administrador";
  const enlace = (href: string, icono: LucideIcon, texto: string) => (
    <Enlace href={href} actual={ruta} icono={icono} plegado={plegado} alNavegar={alNavegar}>
      {texto}
    </Enlace>
  );
  return (
    <nav aria-label="Secciones del panel" className="flex flex-col gap-1">
      <Grupo titulo="Principal" primero plegado={plegado}>
        {enlace(RUTAS.panel.inicio, House, "Inicio")}
        {enlace("/panel/punto-venta", ShoppingCart, "Punto de venta")}
        {enlace("/panel/ventas", Receipt, "Ventas")}
        {enlace("/panel/pedidos", ClipboardList, "Pedidos")}
        {enlace("/panel/produccion", ChefHat, "Producción")}
        {enlace("/panel/clientes", Users, "Clientes")}
      </Grupo>
      <Grupo titulo="Catálogo y stock" plegado={plegado}>
        {enlace("/panel/productos", Package, "Productos")}
        {enlace("/panel/vidriera", Store, "Vidriera")}
        {enlace("/panel/existencias", Boxes, "Existencias")}
        {enlace("/panel/insumos", Wheat, "Insumos")}
        {enlace("/panel/lotes-por-vencer", CalendarClock, "Lotes por vencer")}
        {enlace("/panel/proveedores", Truck, "Proveedores")}
        {esAdministrador && enlace("/panel/cotizaciones", FileText, "Cotizaciones")}
        {esAdministrador && enlace("/panel/historico-precios", TrendingUp, "Histórico de precios")}
      </Grupo>
      {esAdministrador && (
        <Grupo titulo="Administración" plegado={plegado}>
          {enlace("/panel/cierre-caja", Wallet, "Cierre de caja")}
          {enlace("/panel/reportes", ChartColumn, "Reportes")}
          {enlace("/panel/empleados", UserCog, "Usuarios")}
          {enlace("/panel/parametros", Settings, "Parámetros")}
          {enlace("/panel/periodos-no-laborables", CalendarOff, "Días no laborables")}
          {enlace("/panel/campana-reactivacion", Megaphone, "Campaña de reactivación")}
          {enlace("/panel/auditoria", ShieldCheck, "Auditoría")}
        </Grupo>
      )}
    </nav>
  );
}

/**
 * El logo de la barra lateral: completo cuando el menú está desplegado y solo el cupcake cuando
 * está plegado.
 */
function LogoDelPanel({ plegado }: { plegado: boolean }) {
  return (
    <Link
      href={RUTAS.panel.inicio}
      aria-label="SweetVG, pastelería artesanal: ir al inicio del panel"
      className="flex h-16 shrink-0 items-center justify-center border-b border-beige/15 px-3"
    >
      {/* El logo tiene verde y marrón oscuros: va sobre una placa beige para que se lea. */}
      {plegado ? (
        <span aria-hidden="true" className="relative block size-11 overflow-hidden rounded-md bg-beige">
          <Image
            src="/logo.png"
            alt=""
            width={900}
            height={300}
            className="absolute -left-[128px] top-0 h-auto w-[300px] max-w-none"
          />
        </span>
      ) : (
        <span className="rounded-md bg-beige px-3 py-1">
          <Image src="/logo.png" alt="" width={900} height={300} priority className="h-11 w-auto" />
        </span>
      )}
    </Link>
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
  // Desplegado: íconos y nombres. Plegado: solo íconos (en pantallas angostas, el menú se oculta).
  // En pantallas medianas arranca plegado para dejarle lugar al contenido.
  const [desplegado, setDesplegado] = useState(
    () => typeof window === "undefined" || window.matchMedia?.("(min-width: 1024px)").matches !== false,
  );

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

  // Mientras tenga la contraseña provisoria solo puede cambiarla: el servidor no le deja usar otra cosa.
  const conMenu = !perfil.cambioObligatorio;
  const alNavegar = () => {
    if (esPantallaAngosta()) setDesplegado(false);
  };

  return (
    <div className="flex min-h-screen bg-background bg-[url(/olive.jpg)] bg-cover bg-fixed bg-center">
      {conMenu && (
        <>
          {desplegado && (
            <button
              type="button"
              aria-label="Cerrar el menú"
              tabIndex={-1}
              onClick={() => setDesplegado(false)}
              className="fixed inset-0 z-30 bg-black/30 md:hidden"
            />
          )}
          <aside
            className={cn(
              "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-ink bg-ink text-beige transition-[width,transform] duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 md:shrink-0",
              desplegado ? "w-64" : "w-[4.5rem] -translate-x-full",
            )}
          >
            <LogoDelPanel plegado={!desplegado} />
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-3">
              <Menu perfil={perfil} ruta={ruta} plegado={!desplegado} alNavegar={alNavegar} />
            </div>
          </aside>
        </>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-ink bg-ink px-4 text-beige">
          <div className="flex items-center gap-3">
            {conMenu && (
              <button
                type="button"
                aria-label={desplegado ? "Plegar el menú" : "Desplegar el menú"}
                aria-expanded={desplegado}
                onClick={() => setDesplegado((actual) => !actual)}
                className={cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "hover:bg-beige/10 hover:text-beige aria-expanded:bg-transparent aria-expanded:text-beige")}
              >
                <IconoMenu aria-hidden="true" className="size-5" />
              </button>
            )}
            <span className="hidden rounded-full bg-oliva-claro px-2.5 py-0.5 text-xs font-semibold text-bosque sm:inline">
              Panel interno
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Link
              href="/panel/mi-perfil"
              aria-label={`Mi perfil: ${perfil.nombre} ${perfil.apellido}, ${perfil.rol}`}
              title={`${perfil.nombre} ${perfil.apellido} · ${perfil.rol}`}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "h-auto min-h-11 gap-2 px-4 text-sm font-semibold text-beige hover:bg-beige/10 hover:text-beige",
              )}
            >
              <UserRound aria-hidden="true" className="size-5" />
              Mi perfil
            </Link>
            <span aria-hidden="true" className="mx-1 h-6 w-px bg-beige/25" />
            {/* El botón es compartido con la tienda: acá solo se le cambian los colores. */}
            <span className="[&>button]:text-beige [&>button:hover]:bg-beige/10 [&>button:hover]:text-beige">
              <BotonCerrarSesion variante="discreto" conIcono />
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
