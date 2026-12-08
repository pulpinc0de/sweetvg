import type { Metadata } from "next";
import { IndiceDeReportes } from "@/components/reportes/IndiceDeReportes";

export const metadata: Metadata = { title: "Reportes · Panel SweetVG" };

export default function Reportes() {
  return <IndiceDeReportes />;
}
