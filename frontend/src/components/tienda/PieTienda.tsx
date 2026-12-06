import Link from "next/link";
import { RUTAS } from "@/lib/rutas";

/** Pie de la tienda. El acceso del personal va acá, discreto, para no confundirlo con el ingreso de clientes. */
export function PieTienda() {
  return (
    <footer className="border-t border-border bg-beige px-4 py-8 text-center text-sm text-ink-soft">
      <p className="flex items-center justify-center gap-2">
        <span aria-hidden="true" className="size-2 rounded-full bg-oliva" />
        SweetVG · Pastelería artesanal · Eldorado, Misiones
      </p>
      <p className="mt-2">
        <Link href={RUTAS.panel.ingresar} className="underline hover:text-terracotta-text">
          Soy parte de la empresa
        </Link>
      </p>
    </footer>
  );
}
