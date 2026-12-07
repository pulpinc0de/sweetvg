import Link from "next/link";

const REPORTES = [
  {
    href: "/panel/reportes/ventas",
    titulo: "Ventas por período",
    texto: "Total recaudado, ticket promedio, canales, los más vendidos y el detalle, en PDF o Excel.",
  },
  {
    href: "/panel/reportes/rentabilidad",
    titulo: "Rentabilidad por producto",
    texto: "Cuánto se ganó con cada producto y categoría: ingresos, costo, ganancia y margen, en PDF o Excel.",
  },
  {
    href: "/panel/reportes/campana-reactivacion",
    titulo: "Efectividad de la campaña",
    texto: "Cuántos clientes contactó la campaña de reactivación, cuántos volvieron a comprar y cuánto compraron.",
  },
  {
    href: "/panel/reportes/pedidos-capacidad",
    titulo: "Estado de pedidos y capacidad",
    texto: "Los pedidos de cada semana por estado y cuánto de la capacidad semanal ocupan, en PDF.",
  },
  {
    href: "/panel/reportes/stock-cotizaciones",
    titulo: "Stock de insumos y cotizaciones",
    texto: "El stock actual de cada insumo y las solicitudes de cotización enviadas, en PDF o Excel.",
  },
];

/** La sección Reportes del panel: un acceso por reporte. */
export function IndiceDeReportes() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-serif text-3xl">Reportes</h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {REPORTES.map((reporte) => (
          <li key={reporte.href}>
            <Link
              href={reporte.href}
              className="flex h-full flex-col gap-1 rounded-2xl border border-border p-5 hover:bg-secondary"
            >
              <span className="font-serif text-xl text-terracotta-text">{reporte.titulo}</span>
              <span className="text-sm text-ink-soft">{reporte.texto}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
