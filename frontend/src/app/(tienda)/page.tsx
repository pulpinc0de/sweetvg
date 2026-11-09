export default function InicioDeLaTienda() {
  return (
    <section className="flex flex-col items-center gap-4 py-16 text-center">
      <h1 className="font-serif text-4xl md:text-5xl">Pastelería artesanal</h1>
      <p className="max-w-xl text-lg text-ink-soft">
        Tortas, porciones, cajas dulces y mesas dulces hechas a mano en Eldorado, Misiones.
      </p>
      <p className="rounded-xl bg-butter px-4 py-2 font-medium text-amber-text">
        Estamos preparando el catálogo online. ¡Pronto vas a poder hacer tus pedidos desde acá!
      </p>
    </section>
  );
}
