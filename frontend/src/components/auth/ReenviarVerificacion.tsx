"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { CampoTexto } from "@/components/ui/Campo";
import { api } from "@/lib/api";
import { aplicarErroresDelServidor } from "@/lib/formularios";
import type { RespuestaMensaje } from "@/types/auth";

const FORMATO_DE_CORREO = /^\S+@\S+\.\S+$/;

interface Props {
  /** Si ya se conoce el correo no se lo vuelve a pedir. */
  email?: string;
}

/** Pide un enlace de confirmación nuevo para un registro que quedó esperando confirmar el correo. */
export function ReenviarVerificacion({ email }: Props) {
  const [generales, setGenerales] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<{ email: string }>({ defaultValues: { email: email ?? "" } });

  const reenviar = useMutation({
    mutationFn: (valores: { email: string }) =>
      api<RespuestaMensaje>("auth/tienda/reenviar-verificacion", {
        metodo: "POST",
        cuerpo: valores,
      }),
    onError: (error) => setGenerales(aplicarErroresDelServidor(error, setError, ["email"])),
  });

  const enviar = handleSubmit((valores) => {
    setGenerales([]);
    reenviar.mutate(valores);
  });

  if (reenviar.isSuccess) {
    return <Alerta tono="exito" mensajes={[reenviar.data.mensaje]} />;
  }

  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-4">
      <Alerta tono="error" mensajes={generales} />
      {!email && (
        <CampoTexto
          etiqueta="Correo electrónico"
          type="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register("email", {
            required: "Ingresá tu correo electrónico.",
            pattern: { value: FORMATO_DE_CORREO, message: "Ingresá un correo electrónico válido." },
          })}
        />
      )}
      <Boton type="submit" variante="secundario" cargando={reenviar.isPending}>
        Enviarme un enlace nuevo
      </Boton>
    </form>
  );
}
