import { MarcoAutenticacion } from "@/components/auth/MarcoAutenticacion";

export default function PanelPublicoLayout({ children }: LayoutProps<"/panel">) {
  return <MarcoAutenticacion>{children}</MarcoAutenticacion>;
}
