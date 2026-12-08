import type { ReactNode } from "react";

/**
 * El fondo marrón (el mismo café noir de "Los más vendidos") de las pantallas de la cuenta del
 * cliente: perfil, pedidos, historial y detalles. Ocupa todo el ancho de la pantalla y cancela el
 * margen del marco de la tienda para pegarse al encabezado y al pie. Lo que va directo sobre el
 * fondo se ve en beige; las tarjetas y recuadros siguen siendo claros (ver `.fondo-cafe`).
 */
export function FondoCafe({ children }: { children: ReactNode }) {
  return (
    <div className="fondo-cafe relative isolate -my-10 min-h-[70svh] py-10">
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-cafe-noir" />
      {children}
    </div>
  );
}
