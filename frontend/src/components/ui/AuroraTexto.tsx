import type { CSSProperties, ReactNode } from "react";

/** Los colores de la paleta de SweetVG para el efecto: terracota, rosa profundo y un oliva más oscuro (para que se lea sobre la foto). */
const COLORES_POR_DEFECTO = ["#b5532f", "#b0695a", "#6b7f45"];

/**
 * Texto con un degradé de colores que se desplaza lentamente (efecto aurora). Con "reducir
 * movimiento" el degradé queda quieto. El texto sigue siendo texto: se lee y se selecciona igual.
 */
export function AuroraTexto({
  children,
  colores = COLORES_POR_DEFECTO,
  velocidad = 1,
  className = "",
}: {
  children: ReactNode;
  colores?: string[];
  /** 1 = una vuelta cada 10 segundos. */
  velocidad?: number;
  className?: string;
}) {
  const estilo = {
    backgroundImage: `linear-gradient(135deg, ${colores.join(", ")}, ${colores[0]})`,
    animationDuration: `${10 / velocidad}s`,
  } as CSSProperties;
  return (
    <span className={`aurora-texto ${className}`} style={estilo}>
      {children}
    </span>
  );
}
