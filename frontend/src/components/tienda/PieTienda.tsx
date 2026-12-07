import { MapPin } from "lucide-react";
import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import { IconoFacebook, IconoInstagram, IconoWhatsApp } from "@/components/ui/IconosMarca";
import { CONTACTO_DEL_NEGOCIO } from "@/lib/negocio";
import { RUTAS } from "@/lib/rutas";

const CONTACTOS: { etiqueta: string; valor: string; icono: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { etiqueta: "WhatsApp", valor: CONTACTO_DEL_NEGOCIO.whatsapp, icono: IconoWhatsApp },
  { etiqueta: "Instagram", valor: CONTACTO_DEL_NEGOCIO.instagram, icono: IconoInstagram },
  { etiqueta: "Facebook", valor: CONTACTO_DEL_NEGOCIO.facebook, icono: IconoFacebook },
  { etiqueta: "Dirección", valor: CONTACTO_DEL_NEGOCIO.direccion, icono: MapPin },
];

const SECCIONES = [
  { href: "/vidriera", texto: "Vidriera" },
  { href: "/tortas", texto: "Tortas personalizadas" },
  { href: "/#mas-vendidos", texto: "Más vendidos" },
  { href: "/#nosotros", texto: "Nosotros" },
] as const;

/**
 * Pie de la tienda: fondo oscuro con los datos de contacto. El acceso del personal va abajo,
 * discreto, para no confundirlo con el ingreso de clientes.
 */
export function PieTienda() {
  return (
    <footer className="bg-bosque text-beige">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.2fr_1fr_1.4fr]">
        <div className="flex flex-col gap-3">
          <p className="font-serif text-3xl">
            Sweet<span className="text-rosado">VG</span>
          </p>
          <p className="text-sm tracking-widest uppercase text-beige/70">Pastelería artesanal</p>
          <p className="max-w-xs text-beige/80">Hecho con amor en Eldorado, Misiones.</p>
        </div>

        <nav aria-label="Secciones del pie" className="flex flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest uppercase text-beige/70">Conocé SweetVG</p>
          <ul className="flex flex-col gap-2">
            {SECCIONES.map(({ href, texto }) => (
              <li key={href}>
                <Link href={href} className="text-beige/90 hover:text-white hover:underline">
                  {texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-semibold tracking-widest uppercase text-beige/70">Contacto</p>
          <ul className="flex flex-col gap-3">
            {CONTACTOS.map(({ etiqueta, valor, icono: Icono }) => (
              <li key={etiqueta} className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <Icono aria-hidden="true" className="size-5" />
                </span>
                <span>
                  <span className="sr-only">{etiqueta}: </span>
                  {valor}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-sm text-beige/70">
          <p>© SweetVG · Pastelería artesanal · Eldorado, Misiones</p>
          <Link href={RUTAS.panel.ingresar} className="underline hover:text-white">
            Soy parte de la empresa
          </Link>
        </div>
      </div>
    </footer>
  );
}
