import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioIngreso } from "@/components/auth/FormularioIngreso";

export const metadata: Metadata = { title: "Ingresar · SweetVG" };

export default function Ingresar() {
  return (
    <Suspense>
      <FormularioIngreso superficie="tienda" />
    </Suspense>
  );
}
