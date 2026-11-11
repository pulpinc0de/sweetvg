import { CatalogoTienda } from "@/components/catalogo/CatalogoTienda";
import { PedidosPersonalizados } from "@/components/tienda/PedidosPersonalizados";

export default function InicioDeLaTienda() {
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col items-center gap-3 py-6 text-center">
        <h1 className="font-serif text-4xl md:text-5xl">Pastelería artesanal</h1>
        <p className="max-w-xl text-lg text-ink-soft">
          Tortas, porciones, cajas dulces y mesas dulces hechas a mano en Eldorado, Misiones.
        </p>
      </section>
      <PedidosPersonalizados />
      <CatalogoTienda />
    </div>
  );
}
