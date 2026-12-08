"use client";

// Adaptado de beUI (beui.dev/micro-interactions/download-button), licencia MIT: ver LICENCIA-beUI.txt.
// Con la paleta de SweetVG, en español, sin sonidos y como enlace.

import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { type MouseEvent, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Etapa = "quieto" | "descargando" | "listo";

const SALIDA = [0.16, 1, 0.3, 1] as const;
const FUNDIDO = { duration: 0.16, ease: SALIDA } as const;
/** Cuánto se queda la tilde antes de volver a ser el botón. */
const MS_CON_TILDE = 1300;

interface Props {
  href: string;
  /** El texto en reposo, por ejemplo "Descargar PDF". */
  children: string;
  /** Hace la descarga: informa el avance de 0 a 1. Si falla, el botón vuelve a su estado inicial. */
  onDownload: (informar: (avance: number) => void) => Promise<unknown>;
  className?: string;
}

/**
 * El botón entero es la barra de progreso: el color lo cruza mientras se descarga y, al terminar, se
 * convierte en una tilde.
 */
export function DownloadButton({ href, children, onDownload, className }: Props) {
  const sinMovimiento = Boolean(useReducedMotion());
  const [etapa, setEtapa] = useState<Etapa>("quieto");
  const [porcentaje, setPorcentaje] = useState(0);
  const objetivo = useMotionValue(0);
  const suave = useSpring(objetivo, { stiffness: 700, damping: 50, mass: 0.5 });
  const derecha = useTransform(sinMovimiento ? objetivo : suave, (v) => `${(1 - v) * 100}%`);
  const recorte = useMotionTemplate`inset(0 ${derecha} 0 0)`;

  function informar(avance: number) {
    const valor = Math.min(1, Math.max(0, avance));
    objetivo.set(valor);
    setPorcentaje(Math.round(valor * 100));
  }

  function reiniciar() {
    objetivo.jump(0);
    suave.jump(0);
    setPorcentaje(0);
    setEtapa("quieto");
  }

  useEffect(() => {
    if (etapa !== "listo") return;
    const espera = setTimeout(reiniciar, MS_CON_TILDE);
    return () => clearTimeout(espera);
    // `reiniciar` solo usa valores estables.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa]);

  async function alTocar(e: MouseEvent) {
    // Con Ctrl o Cmd se respeta lo que haría el navegador.
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (etapa !== "quieto") return;
    setEtapa("descargando");
    try {
      await onDownload(informar);
    } catch {
      reiniciar();
      return;
    }
    informar(1);
    setEtapa("listo");
  }

  const texto = etapa === "descargando" ? `Descargando ${porcentaje}%` : etapa === "listo" ? "Descargado" : children;

  // El contenido va dos veces: en marrón sobre el botón y en blanco sobre el relleno, recortado al avance.
  const contenido = (sobreElRelleno: boolean) => (
    <motion.span
      aria-hidden={sobreElRelleno || undefined}
      className="flex items-center justify-center gap-2 whitespace-nowrap px-5"
      initial={false}
      animate={{ opacity: etapa === "listo" ? 0 : 1 }}
      transition={FUNDIDO}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-4 shrink-0 overflow-hidden"
      >
        <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
        <motion.g
          initial={false}
          animate={etapa === "descargando" && !sinMovimiento ? { y: [-12, 0, 3], opacity: [0, 1, 0] } : { y: 0, opacity: 1 }}
          transition={etapa === "descargando" && !sinMovimiento ? { duration: 0.9, repeat: Infinity } : FUNDIDO}
        >
          <path d="M12 3v11" />
          <path d="M7.5 9.5L12 14l4.5-4.5" />
        </motion.g>
      </svg>
      {texto}
    </motion.span>
  );

  return (
    <>
      <motion.a
        href={href}
        download
        onClick={(e) => void alTocar(e)}
        aria-busy={etapa === "descargando" || undefined}
        aria-label={etapa === "listo" ? "Descargado" : undefined}
        whileTap={sinMovimiento ? undefined : { scale: 0.96 }}
        initial={false}
        animate={{ width: etapa === "listo" ? 44 : "auto" }}
        transition={sinMovimiento ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 30, mass: 0.55 }}
        className={cn(
          "relative isolate inline-flex min-h-11 items-center justify-center overflow-hidden rounded-md border border-input bg-card text-sm font-semibold text-ink hover:bg-secondary",
          className,
        )}
      >
        {contenido(false)}
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center overflow-hidden bg-primary text-primary-foreground"
          style={{ clipPath: recorte }}
        >
          {contenido(true)}
        </motion.span>
        <AnimatePresence>
          {etapa === "listo" && (
            <motion.svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute size-5 text-primary-foreground"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.path
                d="M4.5 12.5l5 5L19.5 7"
                initial={{ pathLength: sinMovimiento ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.32, ease: SALIDA, delay: 0.15 }}
              />
            </motion.svg>
          )}
        </AnimatePresence>
      </motion.a>
      <span aria-live="polite" className="sr-only">
        {etapa === "listo" ? "Descargado" : ""}
      </span>
    </>
  );
}
