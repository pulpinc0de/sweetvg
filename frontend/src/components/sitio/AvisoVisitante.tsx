import Link from "next/link";

/** Para quien no tiene sesión: los precios y la compra son solo para clientes. */
export function AvisoVisitante() {
  return (
    <p className="text-ink-soft">
      Para ver precios y disponibilidad y para comprar,{" "}
      <Link href="/ingresar" className="font-semibold text-terracotta-text underline">
        ingresá
      </Link>{" "}
      o{" "}
      <Link href="/registro" className="font-semibold text-terracotta-text underline">
        creá tu cuenta
      </Link>
      .
    </p>
  );
}
