import type { ReactNode } from "react";
import { Boton } from "./Boton";

/** Estado de carga: se muestra mientras se espera la respuesta del servidor. */
export function Cargando({ texto = "Cargando…", sobreFondoOscuro = false }: { texto?: string; sobreFondoOscuro?: boolean }) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center gap-3 py-12 ${sobreFondoOscuro ? "text-beige" : "text-ink-soft"}`}
    >
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-terracotta border-t-transparent"
      />
      <span>{texto}</span>
    </div>
  );
}

interface EstadoVacioProps {
  titulo: string;
  texto?: string;
  accion?: ReactNode;
}

/** Estado vacío: no hay nada para mostrar, y se explica qué hacer. */
export function EstadoVacio({ titulo, texto, accion }: EstadoVacioProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-input bg-card px-6 py-12 text-center">
      <p className="font-serif text-xl">{titulo}</p>
      {texto && <p className="max-w-md text-ink-soft">{texto}</p>}
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  );
}

interface EstadoErrorProps {
  mensajes: string[];
  alReintentar?: () => void;
}

/** Estado de error: algo falló al traer los datos; se explica y se ofrece reintentar. */
export function EstadoError({ mensajes, alReintentar }: EstadoErrorProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-3xl border border-error/40 bg-error-bg px-6 py-10 text-center text-error"
    >
      <p className="font-semibold">{mensajes[0]}</p>
      {mensajes.slice(1).map((mensaje) => (
        <p key={mensaje}>{mensaje}</p>
      ))}
      {alReintentar && (
        <Boton variante="secundario" onClick={alReintentar}>
          Intentar de nuevo
        </Boton>
      )}
    </div>
  );
}
