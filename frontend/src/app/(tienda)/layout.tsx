import { MarcoTienda } from "@/components/tienda/MarcoTienda";

export default function TiendaLayout({ children }: LayoutProps<"/">) {
  return <MarcoTienda>{children}</MarcoTienda>;
}
