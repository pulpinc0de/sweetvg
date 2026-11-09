import { MarcoPanel } from "@/components/panel/MarcoPanel";

export default function PanelInternoLayout({ children }: LayoutProps<"/panel">) {
  return <MarcoPanel>{children}</MarcoPanel>;
}
