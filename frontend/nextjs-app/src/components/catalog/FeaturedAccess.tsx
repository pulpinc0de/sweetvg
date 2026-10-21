import Link from "next/link";
import type { UserRole } from "@/types/catalog";
import { ClockIcon } from "./Icons";

const actionClass =
  "inline-flex min-h-[50px] items-center rounded-full bg-terracotta px-6 text-base font-semibold text-white hover:bg-terracotta-dark";

interface FeaturedAccessProps {
  role: UserRole;
}

const accesses = [
  {
    title: "Tortas personalizadas",
    lead: "Diseñá tu torta por pisos, sabores y rellenos.",
    detail: "No es una compra inmediata: la preparamos a pedido y la confirmás con una seña.",
    action: "Solicitar Torta Personalizada",
    href: "/solicitar-torta",
    background: "bg-rose",
    accent: "text-terracotta-text",
  },
  {
    title: "Mesas dulces",
    lead: "Cupcakes, galletitas, pop cakes, bocaditos, shots y brigadeiros.",
    detail: "Para tus eventos: se piden con tiempo y se reservan con una seña.",
    action: "Solicitar Mesa Dulce",
    href: undefined,
    background: "bg-butter",
    accent: "text-amber-text",
  },
];

export default function FeaturedAccess({ role }: FeaturedAccessProps) {
  return (
    <section className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-2">
      {accesses.map((access) => (
        <div key={access.title} className={`flex flex-col gap-3 rounded-[28px] p-8 ${access.background}`}>
          <span className={`inline-flex items-center gap-2 self-start rounded-full bg-paper px-3.5 py-[5px] text-[13.5px] font-semibold ${access.accent}`}>
            <ClockIcon size={15} />
            Se encarga con anticipación · Con seña
          </span>
          <h2 className="max-w-[14ch] font-serif text-[34px] leading-[1.05] lg:text-[42px]">{access.title}</h2>
          <p className="max-w-[36ch] text-[17px] text-[#5a3d30]">{access.lead}</p>
          <p className="max-w-[40ch] text-[14.5px] text-ink-soft">{access.detail}</p>
          <div className="mt-2">
            {role === "client" ? (
              access.href ? (
                <Link href={access.href} className={actionClass}>{access.action}</Link>
              ) : (
                <button type="button" className={actionClass}>{access.action}</button>
              )
            ) : (
              <span className={`text-[14.5px] font-semibold ${access.accent}`}>Iniciá sesión para hacer pedidos</span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
