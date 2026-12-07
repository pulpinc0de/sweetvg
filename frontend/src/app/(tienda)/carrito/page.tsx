import type { Metadata } from "next";
import { AbrirCarrito } from "@/components/carrito/AbrirCarrito";

export const metadata: Metadata = { title: "Tu carrito · SweetVG" };

/** El carrito es un panel lateral: esta dirección lo abre sobre la vidriera (a ella vuelve MercadoPago). */
export default function PaginaCarrito() {
  return <AbrirCarrito />;
}
