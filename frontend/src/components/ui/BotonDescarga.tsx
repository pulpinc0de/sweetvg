"use client";

import { useState } from "react";
import { DownloadButton } from "@/components/motion/download-button";
import { Alerta } from "@/components/ui/Alerta";
import { descargarArchivo } from "@/lib/descargas";
import { comoErrorDeApi } from "@/lib/errores";

/** Descargar un PDF o un Excel, mostrando el avance y, si falla, el motivo. */
export function BotonDescarga({ href, children }: { href: string; children: string }) {
  const [errores, setErrores] = useState<string[]>([]);
  return (
    <div className="flex flex-col items-start gap-2">
      <DownloadButton
        href={href}
        onDownload={async (informar) => {
          setErrores([]);
          try {
            await descargarArchivo(href, informar);
          } catch (error) {
            setErrores(comoErrorDeApi(error).mensajes);
            throw error;
          }
        }}
      >
        {children}
      </DownloadButton>
      <Alerta tono="error" mensajes={errores} />
    </div>
  );
}
