import { MarcoAutenticacion } from "@/components/auth/MarcoAutenticacion";

export default function AutenticacionLayout({ children }: LayoutProps<"/">) {
  return <MarcoAutenticacion>{children}</MarcoAutenticacion>;
}
