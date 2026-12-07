import type { ReactNode } from "react";

/**
 * Envuelve el contenido de una pantalla para que entre suavemente al navegar. Se usa desde los
 * `template.tsx`, que Next vuelve a montar en cada cambio de ruta (el marco, con su encabezado o su
 * menú, queda quieto).
 */
export default function TransicionDePagina({ children }: { children: ReactNode }) {
  return <div className="pagina-entra">{children}</div>;
}
