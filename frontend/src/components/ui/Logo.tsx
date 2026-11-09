import Link from "next/link";

export function Logo({ destino = "/" }: { destino?: string }) {
  return (
    <Link
      href={destino}
      className="font-serif text-2xl text-terracotta-text hover:text-terracotta-dark"
    >
      SweetVG
    </Link>
  );
}
