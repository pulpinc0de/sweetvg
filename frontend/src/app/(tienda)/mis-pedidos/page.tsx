import type { Metadata } from "next";
import Link from "next/link";
import { MisPedidos } from "@/components/solicitudes/MisPedidos";

export const metadata: Metadata = { title: "Mis pedidos · SweetVG" };

export default function PaginaMisPedidos() {
  return (
    <section aria-labelledby="titulo-mis-pedidos" className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-mis-pedidos" className="font-serif text-3xl">
          Mis pedidos
        </h1>
        <p className="text-ink-soft">
          Tus solicitudes y compras en curso: arriba, lo último que pediste. Podés ordenarlas por fecha de compra o de retiro, y elegir si ver primero lo más reciente o lo más antiguo. Lo que ya retiraste
          está en tu{" "}
          <Link href="/cuenta/historial" className="font-semibold text-terracotta-text underline">
            historial de compras
          </Link>
          .
        </p>
      </header>
      <MisPedidos />
    </section>
  );
}
