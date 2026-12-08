import type { ReactNode } from "react";

type Tono = "error" | "exito" | "info";

const TONOS: Record<Tono, string> = {
  error: "border-error/40 bg-error-bg text-error",
  exito: "border-oliva/50 bg-oliva-claro text-bosque",
  info: "border-border bg-secondary text-ink",
};

interface Props {
  tono: Tono;
  /** Varios mensajes se muestran como lista. */
  mensajes?: string[];
  children?: ReactNode;
  className?: string;
}

/** Aviso general. Los errores se anuncian de inmediato a los lectores de pantalla. */
export function Alerta({ tono, mensajes = [], children, className = "" }: Props) {
  if (mensajes.length === 0 && !children) return null;
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className={`rounded-2xl border px-4 py-3 text-sm font-medium ${TONOS[tono]} ${className}`}
    >
      {mensajes.length > 1 ? (
        <ul className="list-disc pl-5">
          {mensajes.map((mensaje) => (
            <li key={mensaje}>{mensaje}</li>
          ))}
        </ul>
      ) : (
        mensajes[0]
      )}
      {children}
    </div>
  );
}
