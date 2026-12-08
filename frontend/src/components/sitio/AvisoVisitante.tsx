import Link from "next/link";

/** Para quien no tiene sesión: los precios y la compra son solo para clientes. */
export function AvisoVisitante({ sobreFondoOscuro = false }: { sobreFondoOscuro?: boolean }) {
  const enlace = sobreFondoOscuro ? "text-rosado" : "text-terracotta-text";
  return (
    <p className={sobreFondoOscuro ? "text-beige/85" : "text-ink-soft"}>
      Para ver precios y disponibilidad y para comprar,{" "}
      <Link href="/ingresar" className={`font-semibold underline ${enlace}`}>
        ingresá
      </Link>{" "}
      o{" "}
      <Link href="/registro" className={`font-semibold underline ${enlace}`}>
        creá tu cuenta
      </Link>
      .
    </p>
  );
}
