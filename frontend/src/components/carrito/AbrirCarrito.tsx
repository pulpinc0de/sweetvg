"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCarritoLateral } from "@/components/carrito/CarritoLateral";
import { Cargando } from "@/components/ui/Estados";

/** Abre el carrito lateral y deja la vidriera detrás. */
export function AbrirCarrito() {
  const { abrir } = useCarritoLateral();
  const router = useRouter();

  useEffect(() => {
    abrir();
    router.replace("/vidriera");
  }, [abrir, router]);

  return <Cargando texto="Abriendo tu carrito…" />;
}
