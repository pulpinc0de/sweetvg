import type { Metadata } from "next";
import { ConsultaAuditoria } from "@/components/auditoria/ConsultaAuditoria";

// Depende de la sesión de quien la abre: no hay nada que mostrar al instante antes de saber quién es.
export const instant = false;

export const metadata: Metadata = { title: "Auditoría · Panel SweetVG" };

export default function PaginaAuditoria() {
  return <ConsultaAuditoria />;
}
