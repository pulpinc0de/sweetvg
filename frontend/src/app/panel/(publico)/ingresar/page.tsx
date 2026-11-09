import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioIngreso } from "@/components/auth/FormularioIngreso";

export const metadata: Metadata = { title: "Panel interno · SweetVG" };

export default function IngresarAlPanel() {
  return (
    <Suspense>
      <FormularioIngreso superficie="panel" />
    </Suspense>
  );
}
