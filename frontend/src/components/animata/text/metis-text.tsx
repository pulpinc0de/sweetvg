// De animata.design (text/metis-text). Su hoja de estilos está en `app/globals.css`.
import type React from "react";

import { cn } from "@/lib/utils";

export interface MetisTextProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
  as?: "span" | "a" | "p";
  /** Si es verdadero, el subrayado responde al pasar sobre un ancestro con `.group` (por ejemplo, un enlace). */
  groupHover?: boolean;
  /** Clases del texto interno. */
  labelClassName?: string;
}

/** Subrayado que se dibuja desde la izquierda al pasar el mouse y se va hacia la derecha. */
export default function MetisText({
  children,
  as: Tag = "span",
  groupHover = false,
  className,
  labelClassName,
  ...props
}: MetisTextProps) {
  return (
    <Tag className={cn("metis-text relative inline-block max-w-full", groupHover && "metis-text--group", className)} {...props}>
      <span className={cn("block", labelClassName)}>{children}</span>
    </Tag>
  );
}
