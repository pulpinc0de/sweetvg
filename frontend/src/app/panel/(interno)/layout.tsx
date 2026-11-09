import { Suspense } from "react";
import { MarcoPanel } from "@/components/panel/MarcoPanel";
import { Cargando } from "@/components/ui/Estados";

export default function PanelInternoLayout({ children }: LayoutProps<"/panel">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando el panel…" />}>
      <MarcoPanel>{children}</MarcoPanel>
    </Suspense>
  );
}
