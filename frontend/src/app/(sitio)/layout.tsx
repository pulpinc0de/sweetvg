import { MarcoTienda } from "@/components/tienda/MarcoTienda";

/** Las pantallas de presentación de la tienda: portada, vidriera, tortas, más vendidos y nosotros. */
export default function SitioLayout({ children }: LayoutProps<"/">) {
  return <MarcoTienda contenedor={false}>{children}</MarcoTienda>;
}
