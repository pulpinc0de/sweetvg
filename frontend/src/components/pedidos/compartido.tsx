"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CampoTexto } from "@/components/ui/Campo";
import type { ErrorDeApi } from "@/lib/errores";
import type { EstadoDePago, EstadoPedido, FiltrosDeFecha } from "@/types/pedidos";

type Tono = "ok" | "apagado" | "aviso";

/** El color de la insignia de un estado: solo presentación, el estado lo decide el servidor. */
export function tonoDeEstado(estado: EstadoPedido): Tono {
  if (estado === "PendienteDeSena") return "aviso";
  if (estado === "Entregado" || estado === "Cancelado") return "apagado";
  return "ok";
}

/** Con saldo pendiente se marca como aviso: falta cobrar el resto al retirar. */
export function tonoDePago(estado: EstadoDePago): Tono {
  if (estado === "PagadoCompleto") return "ok";
  if (estado === "SenaPagada") return "aviso";
  return "apagado";
}

/** Un teléfono que se puede tocar para llamar. */
export function Telefono({ numero }: { numero: string | null }) {
  if (!numero) return <span className="text-ink-soft">Sin teléfono</span>;
  return (
    <a href={`tel:${numero.replace(/[^\d+]/g, "")}`} className="text-terracotta-text underline">
      {numero}
    </a>
  );
}

const PESTANAS = [
  { href: "/panel/pedidos", texto: "Agenda" },
  { href: "/panel/pedidos/buscar", texto: "Buscar pedido" },
  { href: "/panel/pedidos/nuevo", texto: "Nuevo pedido en el local" },
];

/** Las dos vistas de la sección: la agenda de los pedidos en curso y la búsqueda de cualquier pedido. */
export function NavegacionPedidos() {
  const ruta = usePathname();
  return (
    <nav aria-label="Vistas de pedidos" className="flex gap-2 border-b border-border">
      {PESTANAS.map((pestana) => {
        const actual = ruta === pestana.href;
        return (
          <Link
            key={pestana.href}
            href={pestana.href}
            aria-current={actual ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${
              actual
                ? "border-terracotta text-terracotta-text"
                : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {pestana.texto}
          </Link>
        );
      })}
    </nav>
  );
}

/** "Desde" y "hasta" de la fecha de retiro, con los errores que devuelva el servidor junto a cada uno. */
export function CamposDeFecha({
  filtros,
  error,
  alCambiar,
}: {
  filtros: FiltrosDeFecha;
  error: ErrorDeApi | null;
  alCambiar: (cambios: Partial<FiltrosDeFecha>) => void;
}) {
  return (
    <>
      <CampoTexto
        etiqueta="Retiro desde"
        type="date"
        value={filtros.desde}
        error={error?.errores.desde?.[0]}
        onChange={(evento) => alCambiar({ desde: evento.target.value })}
      />
      <CampoTexto
        etiqueta="Retiro hasta"
        type="date"
        value={filtros.hasta}
        error={error?.errores.hasta?.[0]}
        onChange={(evento) => alCambiar({ hasta: evento.target.value })}
      />
    </>
  );
}

/** Si el error es de un filtro, se muestra junto al filtro y no como una falla general. */
export function esErrorDeFiltros(error: ErrorDeApi | null): boolean {
  return Boolean(error && Object.keys(error.errores).length > 0);
}
