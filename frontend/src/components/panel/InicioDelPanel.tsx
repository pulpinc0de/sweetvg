"use client";

import Link from "next/link";
import { AvisoDeStockBajo } from "@/components/insumos/AvisoDeStockBajo";
import { AvisoDeVencimientos } from "@/components/insumos/AvisoDeVencimientos";
import { AvisoDeSolicitudes } from "@/components/panel/AvisoDeSolicitudes";
import { AvisoDeCancelaciones } from "@/components/pedidos/AvisoDeCancelaciones";
import { AvisoDeInsumos } from "@/components/pedidos/AvisoDeInsumos";
import { useSesion } from "@/hooks/useSesion";

export function InicioDelPanel() {
  const { data: perfil } = useSesion();
  if (!perfil) return null;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-serif text-3xl">Hola, {perfil.nombre}</h1>
        <p className="text-ink-soft">Bienvenida/o al panel interno de SweetVG.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <AvisoDeSolicitudes />
        <AvisoDeCancelaciones />
        <AvisoDeInsumos />
        <AvisoDeStockBajo />
        <AvisoDeVencimientos />
      </div>

      <ul className="grid gap-4 sm:grid-cols-2">
        <li>
          <Link
            href="/panel/solicitudes"
            className="flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta"
          >
            <span className="font-serif text-xl">Solicitudes</span>
            <span className="text-sm text-ink-soft">
              Revisar los pedidos personalizados de la tienda, estimar su costo y confirmarlos o rechazarlos.
            </span>
          </Link>
        </li>
        <li>
          <Link
            href="/panel/pedidos"
            className="flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta"
          >
            <span className="font-serif text-xl">Pedidos</span>
            <span className="text-sm text-ink-soft">
              La agenda de los pedidos en curso, buscar cualquier pedido y ver su detalle completo.
            </span>
          </Link>
        </li>
        {/* Mostrar u ocultar según el rol es solo comodidad: el servidor decide los permisos. */}
        {perfil.rol === "Administrador" && (
          <>
            <li>
              <Link
                href="/panel/empleados"
                className="flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta"
              >
                <span className="font-serif text-xl">Usuarios</span>
                <span className="text-sm text-ink-soft">
                  Dar de alta, modificar, desactivar y reactivar las cuentas del personal.
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/panel/parametros"
                className="flex h-full flex-col gap-1 rounded-xl border border-line bg-paper p-5 hover:border-terracotta"
              >
                <span className="font-serif text-xl">Parámetros</span>
                <span className="text-sm text-ink-soft">
                  Plazos, precios, capacidad, alertas y descuentos del sistema.
                </span>
              </Link>
            </li>
          </>
        )}
      </ul>
    </section>
  );
}
