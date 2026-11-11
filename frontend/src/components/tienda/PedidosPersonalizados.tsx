import Link from "next/link";

const TARJETA =
  "flex flex-col gap-2 rounded-xl border border-line-strong bg-white p-5 transition-colors hover:bg-paper";

/** Accesos para pedir una torta personalizada o una mesa dulce. Quien no tenga sesión pasa antes por el ingreso. */
export function PedidosPersonalizados() {
  return (
    <section aria-labelledby="titulo-pedidos" className="flex flex-col gap-4">
      <h2 id="titulo-pedidos" className="font-serif text-2xl">
        Pedidos personalizados
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/pedir-torta" className={TARJETA}>
          <span className="font-serif text-xl">Solicitar torta personalizada</span>
          <span className="text-ink-soft">
            Elegí la cubierta, los pisos, los sabores y los rellenos. Te respondemos con el precio
            final.
          </span>
        </Link>
        <Link href="/pedir-mesa-dulce" className={TARJETA}>
          <span className="font-serif text-xl">Solicitar mesa dulce</span>
          <span className="text-ink-soft">
            Cupcakes, galletitas, pop cakes, bocaditos, shots y brigadeiros para tu evento.
          </span>
        </Link>
      </div>
    </section>
  );
}
