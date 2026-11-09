import Link from "next/link";
import { RUTAS } from "@/lib/rutas";

/** Pie de la tienda. El acceso del personal va acá, discreto, para no confundirlo con el ingreso de clientes. */
export function PieTienda() {
  return (
    <footer className="border-t border-line bg-paper px-4 py-6 text-center text-sm text-ink-soft">
      <p>SweetVG · Pastelería artesanal · Eldorado, Misiones</p>
      <p className="mt-2">
        <Link href={RUTAS.panel.ingresar} className="underline hover:text-terracotta-text">
          Soy parte de la empresa
        </Link>
      </p>
    </footer>
  );
}
