import { AvisoNoLaborable } from "@/components/tienda/AvisoNoLaborable";
import { EncabezadoTienda } from "@/components/tienda/EncabezadoTienda";
import { PieTienda } from "@/components/tienda/PieTienda";

export default function TiendaLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <EncabezadoTienda />
      <AvisoNoLaborable />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
      <PieTienda />
    </div>
  );
}
