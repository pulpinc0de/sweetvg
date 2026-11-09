"use client";

import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { useGuardarSesion } from "@/hooks/useSesion";
import { api } from "@/lib/api";
import { comoErrorDeApi } from "@/lib/errores";
import type { RespuestaSesion } from "@/types/auth";

const ID_DE_CLIENTE = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

interface Props {
  superficie: "tienda" | "panel";
  alExito: (sesion: RespuestaSesion) => void;
}

/**
 * "Continuar con Google". Google le entrega a la pantalla un token firmado; el servidor lo valida
 * (firma, vencimiento y correo verificado) y decide si esa persona puede entrar.
 * Sin ID de cliente configurado, el botón no se muestra.
 */
export function BotonGoogle({ superficie, alExito }: Props) {
  const guardarSesion = useGuardarSesion();
  const [mensajes, setMensajes] = useState<string[]>([]);

  const ingresar = useMutation({
    mutationFn: (credencial: string) =>
      api<RespuestaSesion>(`auth/${superficie}/google`, {
        metodo: "POST",
        cuerpo: { credencial },
      }),
    onSuccess: (sesion) => {
      guardarSesion(sesion.usuario);
      alExito(sesion);
    },
    onError: (error) => setMensajes(comoErrorDeApi(error).mensajes),
  });

  if (!ID_DE_CLIENTE) return null;

  return (
    <div className="flex flex-col items-center gap-3" aria-busy={ingresar.isPending}>
      <div className="flex w-full items-center gap-3 text-sm text-ink-soft" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />o<span className="h-px flex-1 bg-line" />
      </div>
      <Alerta tono="error" mensajes={mensajes} className="w-full" />
      {ingresar.isPending ? (
        <p role="status" className="py-2 text-ink-soft">
          Ingresando con Google…
        </p>
      ) : (
        <GoogleOAuthProvider clientId={ID_DE_CLIENTE}>
          <GoogleLogin
            text="continue_with"
            shape="rectangular"
            width="320"
            onSuccess={({ credential }) => {
              setMensajes([]);
              if (credential) ingresar.mutate(credential);
              else setMensajes(["No pudimos conectar con Google. Intentá de nuevo."]);
            }}
            onError={() => setMensajes(["No pudimos conectar con Google. Intentá de nuevo."])}
          />
        </GoogleOAuthProvider>
      )}
    </div>
  );
}
