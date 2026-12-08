import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioRestablecer } from "@/components/auth/FormularioRestablecer";

export const metadata: Metadata = { title: "Nueva contraseña · SweetVG" };

export default function RestablecerContrasena() {
  return (
    <Suspense>
      <FormularioRestablecer />
    </Suspense>
  );
}
