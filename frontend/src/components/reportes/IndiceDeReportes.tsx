import Link from "next/link";

const REPORTES = [
  {
    href: "/panel/reportes/ventas",
    titulo: "Ventas por período",
    texto: "Total recaudado, ticket promedio, canales, los más vendidos y el detalle, en PDF o Excel.",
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
              className="flex h-full flex-col gap-1 rounded-xl border border-line p-5 hover:bg-paper"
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
