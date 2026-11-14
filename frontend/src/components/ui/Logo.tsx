import Image from "next/image";
import Link from "next/link";

const ALTO = { normal: "h-11", grande: "h-20" } as const;

/** El logo de SweetVG, que lleva al inicio de la tienda o del panel. */
export function Logo({
  destino = "/",
  tamano = "normal",
}: {
  destino?: string;
  tamano?: keyof typeof ALTO;
}) {
  return (
    <Link href={destino} className="inline-flex shrink-0 rounded-lg">
      <Image
        src="/logo.png"
        alt="SweetVG, pastelería artesanal: ir al inicio"
        width={900}
        height={300}
        priority
        className={`${ALTO[tamano]} w-auto`}
      />
    </Link>
  );
}
