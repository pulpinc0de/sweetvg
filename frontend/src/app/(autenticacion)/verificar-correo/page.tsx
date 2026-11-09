import type { Metadata } from "next";
import { Suspense } from "react";
import { VerificarCorreo } from "@/components/auth/VerificarCorreo";

export const metadata: Metadata = { title: "Confirmar correo · SweetVG" };

export default function VerificarCorreoPagina() {
  return (
    <Suspense>
      <VerificarCorreo />
    </Suspense>
  );
}
