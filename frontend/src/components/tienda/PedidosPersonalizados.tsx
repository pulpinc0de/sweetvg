import { CakeSlice, Cookie } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/primitivos/card";

const TARJETA =
  "h-full gap-3 px-6 transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring";

/** Accesos para pedir una torta personalizada o una mesa dulce. Quien no tenga sesión pasa antes por el ingreso. */
export function PedidosPersonalizados() {
  return (
    <section aria-labelledby="titulo-pedidos" className="flex flex-col gap-4">
      <h2 id="titulo-pedidos" className="font-serif text-2xl">
        Pedidos personalizados
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/pedir-torta" className="rounded-2xl outline-none">
          <Card className={TARJETA}>
            <span className="flex size-11 items-center justify-center rounded-full bg-oliva-claro text-bosque">
              <CakeSlice aria-hidden="true" className="size-5" />
            </span>
            <span className="font-serif text-xl">Comprar torta personalizada</span>
            <span className="text-ink-soft">
              Elegí la cubierta, los pisos, los sabores y los rellenos, y mirá el precio al instante.
            </span>
          </Card>
        </Link>
        <Link href="/pedir-mesa-dulce" className="rounded-2xl outline-none">
          <Card className={TARJETA}>
            <span className="flex size-11 items-center justify-center rounded-full bg-oliva-claro text-bosque">
              <Cookie aria-hidden="true" className="size-5" />
            </span>
            <span className="font-serif text-xl">Comprar mesa dulce</span>
            <span className="text-ink-soft">
              Cupcakes, galletitas, pop cakes, bocaditos, shots y brigadeiros para tu evento.
            </span>
          </Card>
        </Link>
      </div>
    </section>
  );
}
