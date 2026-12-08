import { FondoCafe } from "@/components/ui/FondoCafe";

/** Las pantallas de la cuenta del cliente van sobre el fondo marrón. */
export default function CuentaLayout({ children }: LayoutProps<"/">) {
  return <FondoCafe>{children}</FondoCafe>;
}
