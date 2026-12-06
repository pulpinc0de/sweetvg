"use client";

import Link from "next/link";
import { useState } from "react";
import { BuscarCobrosDePedidos } from "./BuscarCobrosDePedidos";
import { BuscarVentas } from "./BuscarVentas";

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-4xl px-5 py-2 text-sm font-semibold";

type Vista = "ventas" | "cobros";

const VISTAS: { valor: Vista; etiqueta: string }[] = [
  { valor: "ventas", etiqueta: "Ventas y compras online" },
  { valor: "cobros", etiqueta: "Cobros de pedidos" },
];

/**
 * La sección Ventas del panel: las ventas (mostrador y tienda online) y, aparte, los cobros de
 * los pedidos personalizados (señas y saldos), que no son ventas sino pagos de cada pedido.
 */
export function Ventas() {
  const [vista, setVista] = useState<Vista>("ventas");

  return (
    <section aria-labelledby="titulo-ventas" className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 id="titulo-ventas" className="font-serif text-3xl">
          Ventas
        </h1>
        <Link href="/panel/punto-venta" className={`${ENLACE} bg-terracotta text-white hover:bg-terracotta-dark`}>
          Nueva venta
        </Link>
      </header>

      <div role="group" aria-label="Qué mostrar" className="flex flex-wrap gap-2">
        {VISTAS.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={vista === opcion.valor}
            onClick={() => setVista(opcion.valor)}
            className={`${ENLACE} border ${
              vista === opcion.valor
                ? "border-terracotta bg-secondary text-terracotta-text"
                : "border-input bg-card text-ink hover:bg-secondary"
            }`}
          >
            {opcion.etiqueta}
          </button>
        ))}
      </div>

      {vista === "ventas" ? <BuscarVentas /> : <BuscarCobrosDePedidos />}
    </section>
  );
}
