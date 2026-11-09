"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Cargando } from "@/components/ui/Estados";
import { useGuardarSesion } from "@/hooks/useSesion";
import { api } from "@/lib/api";
import { comoErrorDeApi } from "@/lib/errores";
import { RUTAS } from "@/lib/rutas";
import type { RespuestaSesion } from "@/types/auth";
import { TituloDePantalla } from "./MarcoAutenticacion";
import { ReenviarVerificacion } from "./ReenviarVerificacion";

/**
 * Confirma el correo con el enlace recibido. El enlace sirve una sola vez, por eso se usa
 * apenas se abre la pantalla (y una sola vez, aunque React la dibuje dos veces en desarrollo).
 */
export function VerificarCorreo() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const guardarSesion = useGuardarSesion();
  const yaSeUso = useRef(false);

  const verificar = useMutation({
    mutationFn: () =>
      api<RespuestaSesion>("auth/tienda/verificar-correo", {
        metodo: "POST",
        cuerpo: { token },
      }),
    onSuccess: (sesion) => {
      guardarSesion(sesion.usuario);
      router.replace(RUTAS.tienda.inicio);
    },
  });
  const { mutate } = verificar;

  useEffect(() => {
    if (token === "" || yaSeUso.current) return;
    yaSeUso.current = true;
    mutate();
  }, [token, mutate]);

  if (token === "" || verificar.isError) {
    const mensajes =
      token === ""
        ? ["El enlace está incompleto. Pedí uno nuevo para continuar."]
        : comoErrorDeApi(verificar.error).mensajes;
    return (
      <>
        <TituloDePantalla>No pudimos confirmar tu correo</TituloDePantalla>
        <div className="flex flex-col gap-4">
          <Alerta tono="error" mensajes={mensajes} />
          <ReenviarVerificacion />
        </div>
      </>
    );
  }

  return (
    <>
      <TituloDePantalla>Confirmando tu correo</TituloDePantalla>
      <Cargando texto="Un momento, estamos confirmando tu correo…" />
    </>
  );
}
