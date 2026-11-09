import { EncabezadoTienda } from "@/components/tienda/EncabezadoTienda";

export default function TiendaLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col">
      <EncabezadoTienda />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
      <footer className="border-t border-line bg-paper px-4 py-6 text-center text-sm text-ink-soft">
        SweetVG · Pastelería artesanal · Eldorado, Misiones
      </footer>
    </div>
  );
}
